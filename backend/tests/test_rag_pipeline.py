from backend.api.models.models import User
from backend.api.rag.vectorstore import VectorStoreService
from backend.tests.conftest import deterministic_semantic_embed, make_pdf_bytes
from backend.tests.test_security_and_auth import register_and_login


def test_rag_pipeline_grounding_isolation_and_persistence(test_env):
    client = test_env["client"]
    db_factory = test_env["db_session_factory"]
    chroma_dir = test_env["chroma_dir"]

    # 1. Create Admin + User B
    token_a, user_a = register_and_login(client, "Candidate A", "canda@test.dev")
    token_b, user_b = register_and_login(client, "Candidate B", "candb@test.dev")

    db = db_factory()
    db_a = db.query(User).filter(User.id == user_a["id"]).first()
    db_a.role = "admin"
    db.commit()
    db.close()

    headers_a = {"Authorization": f"Bearer {token_a}"}
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # 2. Upload Resume A mentioning Java, Python, and SQL
    pdf_a = make_pdf_bytes([
        "Candidate A Resume\nCore Skills: Java, Python, SQL, PostgreSQL, FastAPI.\n"
        "Project: Built a high-throughput backend service using Python, FastAPI, and SQL indexing."
    ])
    up_a = client.post(
        "/api/v1/resume/upload",
        headers=headers_a,
        files={"file": ("resume_a.pdf", pdf_a, "application/pdf")},
    )
    assert up_a.status_code == 200, up_a.text
    assert up_a.json()["chunk_count"] >= 1
    assert set(["Java", "Python", "SQL"]).issubset(set(up_a.json()["skills_extracted"]))

    # 3. Upload Resume B mentioning Go, Kubernetes, Terraform (must stay isolated from User A)
    pdf_b = make_pdf_bytes([
        "Candidate B Resume\nCore Skills: Go, Kubernetes, Terraform.\n"
        "Project: Infrastructure automation on Kubernetes clusters."
    ])
    up_b = client.post(
        "/api/v1/resume/upload",
        headers=headers_b,
        files={"file": ("resume_b.pdf", pdf_b, "application/pdf")},
    )
    assert up_b.status_code == 200, up_b.text

    # 4. Ask which programming languages Candidate A knows via RAG Playground
    play_langs = client.post(
        "/api/v1/admin/rag-playground",
        headers=headers_a,
        json={"question": "Which programming languages does the candidate know?", "doc_type_filter": "resume", "top_k": 5},
    )
    assert play_langs.status_code == 200, play_langs.text
    data_langs = play_langs.json()
    assert len(data_langs["retrieved_chunks"]) >= 1
    assert "Java" in data_langs["context_passed_to_gemini"]
    assert "Python" in data_langs["context_passed_to_gemini"]
    assert "SQL" in data_langs["context_passed_to_gemini"]
    # Verify User B's resume did NOT leak into User A's retrieval!
    assert "Kubernetes" not in data_langs["context_passed_to_gemini"]
    assert "Terraform" not in data_langs["context_passed_to_gemini"]
    assert "Python" in data_langs["final_answer"]

    # 5. Ask about a skill NOT in Candidate A's resume (Rust / Haskell)
    play_missing = client.post(
        "/api/v1/admin/rag-playground",
        headers=headers_a,
        json={"question": "Does the candidate have Rust and Haskell experience?", "doc_type_filter": "resume", "top_k": 5},
    )
    assert play_missing.status_code == 200
    assert "not found" in play_missing.json()["final_answer"].lower()

    # 6. Verify strict user-specific retrieval for User B via VectorStoreService directly
    vs_restarted = VectorStoreService(
        persist_dir=chroma_dir,
        collection_name="test_rag_collection",
        embed_fn=deterministic_semantic_embed,
    )
    res_b = vs_restarted.search_top_k(
        query="Kubernetes and Go infrastructure",
        user_id=user_b["id"],
        doc_type_filter="resume",
        top_k=5,
    )
    assert len(res_b["results"]) >= 1
    assert all(chunk["document_id"] == up_b.json()["id"] for chunk in res_b["results"])
    assert "Kubernetes" in res_b["results"][0]["content"]

    # And User A still retrieves persisted vectors after fresh VectorStoreService instantiation (backend restart simulation)
    res_a_after_restart = vs_restarted.search_top_k(
        query="Java Python SQL backend",
        user_id=user_a["id"],
        doc_type_filter="resume",
        top_k=5,
    )
    assert len(res_a_after_restart["results"]) >= 1
    assert all(chunk["document_id"] == up_a.json()["id"] for chunk in res_a_after_restart["results"])
    assert "Java" in res_a_after_restart["results"][0]["content"]
