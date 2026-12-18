from datetime import timedelta
from backend.api.auth.jwt import create_access_token
from backend.api.models.models import User
from backend.tests.conftest import make_pdf_bytes


def register_and_login(client, name: str, email: str, password: str = "SecretPass123!"):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "name": name,
            "email": email,
            "password": password,
            "target_role": "Backend Engineer",
            "target_company": "Acme",
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    return data["access_token"], data["user"]


def test_unauthenticated_routes_rejected(test_env):
    client = test_env["client"]
    protected_gets = [
        "/api/v1/auth/me",
        "/api/v1/documents/current",
        "/api/v1/dashboard",
        "/api/v1/interview/history",
        "/api/v1/admin/monitor",
    ]
    for route in protected_gets:
        r = client.get(route)
        assert r.status_code == 401, f"Expected 401 on {route}, got {r.status_code}"

    r_post = client.post("/api/v1/interview/question", json={"category": "Python", "difficulty": "Easy"})
    assert r_post.status_code == 401


def test_invalid_and_expired_jwt_rejected(test_env):
    client = test_env["client"]
    token, user = register_and_login(client, "Alice", "alice@test.dev")

    # Tampered token
    r_bad = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.token.value"})
    assert r_bad.status_code == 401

    # Expired token
    expired_token = create_access_token(
        data={"sub": user["id"], "email": user["email"], "role": "user"},
        expires_delta=timedelta(minutes=-5),
    )
    r_exp = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
    assert r_exp.status_code == 401

    # Valid login works
    r_ok = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r_ok.status_code == 200
    assert r_ok.json()["email"] == "alice@test.dev"


def test_cross_user_access_blocked(test_env):
    client = test_env["client"]
    token_a, _ = register_and_login(client, "User A", "usera@test.dev")
    token_b, _ = register_and_login(client, "User B", "userb@test.dev")

    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # User A uploads resume and creates a session with questions
    pdf_a = make_pdf_bytes(["Alice Resume: Python, SQL, FastAPI, Docker experience."])
    up_a = client.post(
        "/api/v1/resume/upload",
        headers=headers_a,
        files={"file": ("alice_resume.pdf", pdf_a, "application/pdf")},
    )
    assert up_a.status_code == 200, up_a.text
    resume_a_id = up_a.json()["id"]

    q_res = client.post(
        "/api/v1/interview/question",
        headers=headers_a,
        json={"category": "Python", "difficulty": "Medium", "count": 2, "rag_mode": "resume"},
    )
    assert q_res.status_code == 200, q_res.text
    session_a_id = q_res.json()["session_id"]
    question_a_id = q_res.json()["questions"][0]["id"]

    # User B cannot view User A's session, answer User A's question, generate User A's report, or delete User A's resume
    assert client.get(f"/api/v1/interview/sessions/{session_a_id}", headers=headers_b).status_code == 403
    assert client.post(
        "/api/v1/interview/answer",
        headers=headers_b,
        json={"question_id": question_a_id, "user_answer": "Trying cross-user answer"},
    ).status_code == 403
    assert client.get(f"/api/v1/interview/report/{session_a_id}", headers=headers_b).status_code == 403
    assert client.delete(f"/api/v1/resume/{resume_a_id}", headers=headers_b).status_code == 403


def test_admin_rbac_enforcement(test_env):
    client = test_env["client"]
    db_factory = test_env["db_session_factory"]

    token_user, _ = register_and_login(client, "Normal User", "normal@test.dev")
    token_admin, admin_user = register_and_login(client, "Admin User", "admin@test.dev")

    # Normal user gets 403 on admin endpoints
    assert client.get("/api/v1/admin/monitor", headers={"Authorization": f"Bearer {token_user}"}).status_code == 403
    assert client.post(
        "/api/v1/admin/rag-playground",
        headers={"Authorization": f"Bearer {token_user}"},
        json={"question": "test"},
    ).status_code == 403

    # Promote admin_user in DB
    db = db_factory()
    db_admin = db.query(User).filter(User.id == admin_user["id"]).first()
    db_admin.role = "admin"
    db.commit()
    db.close()

    r_mon = client.get("/api/v1/admin/monitor", headers={"Authorization": f"Bearer {token_admin}"})
    assert r_mon.status_code == 200, r_mon.text
    body = r_mon.json()
    assert "rag_monitoring" in body
    assert "database_monitoring" in body


def test_malicious_and_invalid_file_upload_rejected(test_env):
    client = test_env["client"]
    token, _ = register_and_login(client, "Upload Tester", "upload@test.dev")
    headers = {"Authorization": f"Bearer {token}"}

    # Unsupported extension (.exe)
    r_exe = client.post(
        "/api/v1/resume/upload",
        headers=headers,
        files={"file": ("malware.exe", b"MZbinary", "application/octet-stream")},
    )
    assert r_exe.status_code == 400

    # Fake PDF without %PDF header
    r_fake_pdf = client.post(
        "/api/v1/resume/upload",
        headers=headers,
        files={"file": ("fake.pdf", b"NOT_A_REAL_PDF_FILE", "application/pdf")},
    )
    assert r_fake_pdf.status_code == 400

    # Empty file
    r_empty = client.post(
        "/api/v1/resume/upload",
        headers=headers,
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert r_empty.status_code == 400


def test_auth_logout_forgot_password_and_profile_update(test_env):
    client = test_env["client"]
    token, _ = register_and_login(client, "Profile User", "profile@test.dev")
    headers = {"Authorization": f"Bearer {token}"}

    # Health check
    r_health = client.get("/api/v1/health")
    assert r_health.status_code == 200
    assert r_health.json()["database"] == "connected"

    # Update profile persists
    r_patch = client.patch(
        "/api/v1/auth/me",
        headers=headers,
        json={"name": "Updated Name", "target_role": "Staff Engineer", "target_company": "Stripe"},
    )
    assert r_patch.status_code == 200
    assert r_patch.json()["name"] == "Updated Name"
    assert r_patch.json()["target_role"] == "Staff Engineer"
    assert r_patch.json()["target_company"] == "Stripe"

    # Logout endpoint requires valid JWT and succeeds
    assert client.post("/api/v1/auth/logout").status_code == 401
    r_logout = client.post("/api/v1/auth/logout", headers=headers)
    assert r_logout.status_code == 200

    # Forgot password
    r_forgot = client.post("/api/v1/auth/forgot-password", json={"email": "profile@test.dev"})
    assert r_forgot.status_code == 200
