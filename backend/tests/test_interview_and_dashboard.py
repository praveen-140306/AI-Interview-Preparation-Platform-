from backend.api.models.models import Answer
from backend.api.services.llm_service import AIServiceError, llm_service
from backend.tests.conftest import make_pdf_bytes
from backend.tests.test_security_and_auth import register_and_login


def test_dashboard_empty_state_has_no_fake_stats(test_env):
    client = test_env["client"]
    token, _ = register_and_login(client, "Fresh User", "fresh@test.dev")
    headers = {"Authorization": f"Bearer {token}"}

    r = client.get("/api/v1/dashboard", headers=headers)
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["totalInterviews"] == 0
    assert d["averageScore"] == 0.0
    assert d["atsScore"] is None
    assert d["hasResume"] is False
    assert d["hasJobDescription"] is False
    assert d["recentSessions"] == []
    assert d["strongTopics"] == []
    assert d["weakTopics"] == []


def test_full_interview_flow_and_real_dashboard_analytics(test_env):
    client = test_env["client"]
    captured_prompts = test_env["captured_prompts"]
    token, _ = register_and_login(client, "Interviewee", "cand@test.dev")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Upload Resume & JD
    pdf = make_pdf_bytes(["Experience: Python, FastAPI, SQL, Docker, React."])
    r_up = client.post(
        "/api/v1/resume/upload",
        headers=headers,
        files={"file": ("cv.pdf", pdf, "application/pdf")},
    )
    assert r_up.status_code == 200
    assert len(r_up.json()["chunks"]) >= 1

    r_jd = client.post(
        "/api/v1/job/upload",
        headers=headers,
        data={
            "title": "Senior Backend Engineer",
            "company": "ScaleCorp",
            "raw_text": "Looking for Python, FastAPI, SQL, Docker, and Kubernetes experience building REST APIs.",
        },
    )
    assert r_jd.status_code == 200
    assert len(r_jd.json()["chunks"]) >= 1
    jd_id = r_jd.json()["id"]

    # List resumes & job descriptions, update JD, verify persistence
    r_list_res = client.get("/api/v1/resume", headers=headers)
    assert r_list_res.status_code == 200
    assert len(r_list_res.json()["resumes"]) == 1

    r_list_jd = client.get("/api/v1/job", headers=headers)
    assert r_list_jd.status_code == 200
    assert len(r_list_jd.json()["job_descriptions"]) == 1

    r_upd_jd = client.put(
        f"/api/v1/job/{jd_id}",
        headers=headers,
        json={
            "title": "Principal Backend Engineer",
            "raw_text": "Lead Python, FastAPI, SQL, Docker, and Kubernetes distributed architecture teams.",
        },
    )
    assert r_upd_jd.status_code == 200
    assert r_upd_jd.json()["title"] == "Principal Backend Engineer"

    # 2. Compute ATS Score
    r_ats = client.post("/api/v1/ats-score", headers=headers)
    assert r_ats.status_code == 200, r_ats.text
    assert r_ats.json()["ats_score"] == 78.5

    # 3. Generate Questions & confirm retrieved context reached prompt
    r_q = client.post(
        "/api/v1/interview/question",
        headers=headers,
        json={"category": "Python", "difficulty": "Medium", "count": 2, "rag_mode": "both"},
    )
    assert r_q.status_code == 200, r_q.text
    q_data = r_q.json()
    session_id = q_data["session_id"]
    questions = q_data["questions"]
    assert len(questions) == 2
    assert len(q_data["top_chunks_retrieved"]) >= 1

    gen_prompt = next(p["prompt"] for p in reversed(captured_prompts) if p["operation"] == "generate_questions")
    assert "FastAPI" in gen_prompt or "Python" in gen_prompt

    # 4. Fetch session questions endpoint & Evaluate Answers
    r_sess_qs = client.get(f"/api/v1/interview/sessions/{session_id}/questions", headers=headers)
    assert r_sess_qs.status_code == 200
    assert len(r_sess_qs.json()["questions"]) == 2

    for q in questions:
        r_ans = client.post(
            "/api/v1/interview/answer",
            headers=headers,
            json={
                "question_id": q["id"],
                "user_answer": "I used SQL indexes, connection pooling, and FastAPI dependency injection.",
            },
        )
        assert r_ans.status_code == 200, r_ans.text
        assert r_ans.json()["overall_score"] == 86.0
        assert r_ans.json()["is_ai_evaluated"] is True
        assert r_ans.json()["followup_question"]

    # 5. Complete Session & Generate Report
    r_rep = client.post(
        "/api/v1/interview/sessions/complete",
        headers=headers,
        json={"session_id": session_id, "session_title": "Python Backend Mock"},
    )
    assert r_rep.status_code == 200, r_rep.text
    rep = r_rep.json()
    assert rep["status"] == "completed"
    assert rep["overallScore"] == 86.0
    assert rep["hiringRecommendation"] == "Hire"

    # 6. History & Dashboard reflect real DB metrics
    r_hist = client.get("/api/v1/interview/history", headers=headers)
    assert r_hist.status_code == 200
    assert len(r_hist.json()["sessions"]) == 1

    r_dash = client.get("/api/v1/dashboard", headers=headers)
    assert r_dash.status_code == 200
    dash = r_dash.json()
    assert dash["totalInterviews"] == 1
    assert dash["averageScore"] == 86.0
    assert dash["totalQuestionsAnswered"] == 2
    assert dash["atsScore"] == 78.5
    assert dash["preparationProgress"] == 100
    assert len(dash["recentSessions"]) == 1
    assert len(dash["strongTopics"]) >= 1


def test_gemini_failure_does_not_save_fake_scores(test_env, monkeypatch):
    client = test_env["client"]
    db_factory = test_env["db_session_factory"]
    token, _ = register_and_login(client, "Failure Tester", "fail@test.dev")
    headers = {"Authorization": f"Bearer {token}"}

    # Generate a question in llm_only mode first
    r_q = client.post(
        "/api/v1/interview/question",
        headers=headers,
        json={"category": "System Design", "difficulty": "Medium", "count": 1, "rag_mode": "llm_only"},
    )
    assert r_q.status_code == 200
    q_id = r_q.json()["questions"][0]["id"]

    # Simulate Gemini outage during answer evaluation
    def failing_generate_json(*args, **kwargs):
        raise AIServiceError("Gemini quota exceeded", status_code=429, error_code="GEMINI_GENERATION_FAILED")

    monkeypatch.setattr(llm_service, "generate_json", failing_generate_json)

    r_ans = client.post(
        "/api/v1/interview/answer",
        headers=headers,
        json={"question_id": q_id, "user_answer": "Consistent hashing distributes keys evenly."},
    )
    assert r_ans.status_code == 429

    # Confirm NO fake 85/100 answer row was saved in the database
    db = db_factory()
    saved_ans = db.query(Answer).filter(Answer.question_id == q_id).first()
    db.close()
    assert saved_ans is None
