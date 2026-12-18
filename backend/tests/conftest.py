import math
import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Tuple

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

# Ensure project root is on sys.path
ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.api.core.config import settings
from backend.api.database.session import Base, get_db
from backend.api.rag.vectorstore import VectorStoreService
from backend.api.routers import documents, interview, dashboard, admin, health
from backend.api.services.llm_service import llm_service
from backend.main import app


CONCEPT_AXES = [
    ["java", "jvm", "spring"],
    ["python", "fastapi", "django", "pandas"],
    ["sql", "postgres", "postgresql", "mysql", "database", "dbms"],
    ["react", "typescript", "javascript", "frontend", "vite"],
    ["docker", "kubernetes", "k8s", "container", "terraform", "go", "golang"],
    ["rag", "chromadb", "vector", "embedding", "llm", "gemini", "ai"],
    ["system", "design", "architecture", "cache", "redis", "scaling"],
    ["behavioral", "leadership", "team", "conflict", "project"],
]


def deterministic_semantic_embed(texts: List[str], task_type: str = "RETRIEVAL_DOCUMENT") -> Tuple[List[List[float]], Dict[str, Any]]:
    """Deterministic concept-space semantic embedding for offline unit tests."""
    vectors: List[List[float]] = []
    for text in texts:
        lower = text.lower()
        vec = [0.05] * len(CONCEPT_AXES)
        for idx, keywords in enumerate(CONCEPT_AXES):
            for kw in keywords:
                if kw in lower:
                    vec[idx] += 1.0
        norm = math.sqrt(sum(x * x for x in vec))
        vectors.append([x / norm for x in vec] if norm > 0 else vec)
    return vectors, {"model": "test-semantic-embed", "latency_ms": 1.2, "cache_hits": 0, "dimension": len(CONCEPT_AXES)}


def make_pdf_bytes(pages_text: List[str]) -> bytes:
    import fitz

    doc = fitz.open()
    for text in pages_text:
        page = doc.new_page()
        page.insert_text((72, 72), text)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


@pytest.fixture()
def test_env(tmp_path, monkeypatch):
    db_path = tmp_path / "test_interview.db"
    chroma_dir = tmp_path / "test_chroma"
    db_url = f"sqlite:///{db_path.as_posix()}"

    test_engine = create_engine(db_url, connect_args={"check_same_thread": False})

    @event.listens_for(test_engine, "connect")
    def _fk_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    test_vs = VectorStoreService(
        persist_dir=str(chroma_dir),
        collection_name="test_rag_collection",
        embed_fn=deterministic_semantic_embed,
    )

    # Swap vector_store_service across routers for isolated test run
    monkeypatch.setattr(documents, "vector_store_service", test_vs)
    monkeypatch.setattr(interview, "vector_store_service", test_vs)
    monkeypatch.setattr(dashboard, "vector_store_service", test_vs)
    monkeypatch.setattr(admin, "vector_store_service", test_vs)
    monkeypatch.setattr(health, "vector_store_service", test_vs)

    app.dependency_overrides[get_db] = override_get_db

    captured_prompts: List[Dict[str, Any]] = []

    def fake_generate_json(prompt: str, operation: str = "generate_json"):
        captured_prompts.append({"operation": operation, "prompt": prompt})
        if operation == "resume_analysis":
            skills = []
            for skill in ["Java", "Python", "SQL", "React", "TypeScript", "Docker", "Go", "Kubernetes", "Terraform"]:
                if skill.lower() in prompt.lower():
                    skills.append(skill)
            return {
                "candidate_name": "Candidate",
                "skills_extracted": skills,
                "projects_extracted": ["Extracted project from resume"],
                "experience_summary": ["Software Engineer experience"],
                "education_extracted": ["B.S. Computer Science"],
                "missing_info": [],
            }, {"model": settings.GEMINI_MODEL, "latency_ms": 12.5, "prompt_tokens": 120, "output_tokens": 60}

        if operation == "jd_analysis":
            req_skills = []
            for skill in ["Java", "Python", "SQL", "FastAPI", "ChromaDB", "Docker", "Kubernetes"]:
                if skill.lower() in prompt.lower():
                    req_skills.append(skill)
            return {
                "required_skills": req_skills,
                "responsibilities": ["Build scalable backend APIs"],
                "technical_requirements": ["Production experience with RAG & databases"],
            }, {"model": settings.GEMINI_MODEL, "latency_ms": 11.0, "prompt_tokens": 100, "output_tokens": 50}

        if operation == "ats_analysis":
            return {
                "ats_score": 78.5,
                "formatting_score": 88.0,
                "keyword_match_percentage": 75.0,
                "matched_skills": ["Python", "SQL"],
                "missing_skills": ["Kubernetes"],
                "strengths": ["Strong Python & SQL alignment"],
                "weaknesses": ["Missing Kubernetes deployment details"],
                "actionable_recommendations": ["Add container orchestration metrics"],
            }, {"model": settings.GEMINI_MODEL, "latency_ms": 15.0, "prompt_tokens": 200, "output_tokens": 80}

        if operation == "generate_questions":
            return [
                {
                    "question": "Explain how you used Python and SQL in your backend services.",
                    "category": "Python",
                    "difficulty": "Medium",
                    "expected_topics": ["Python", "SQL Indexing", "Query Optimization"],
                },
                {
                    "question": "How did you structure Java services for maintainability?",
                    "category": "Java",
                    "difficulty": "Medium",
                    "expected_topics": ["Java", "OOPS", "Concurrency"],
                },
            ], {"model": settings.GEMINI_MODEL, "latency_ms": 18.0, "prompt_tokens": 250, "output_tokens": 110}

        if operation == "evaluate_answer":
            return {
                "accuracy_score": 88.0,
                "communication_score": 84.0,
                "overall_score": 86.0,
                "technical_correctness": "Strong",
                "strengths": ["Clear explanation of indexing and connection pooling"],
                "weaknesses": ["Could mention transaction isolation levels"],
                "missing_concepts": ["MVCC Isolation"],
                "feedback": "Accurate and well-structured technical response.",
                "improvement_tips": "Discuss trade-offs under high write concurrency.",
                "ideal_sample_answer": "Use parameterized queries, B-Tree indexes, and bounded connection pools.",
                "followup_question": "How would you handle connection pool saturation under traffic spikes?",
            }, {"model": settings.GEMINI_MODEL, "latency_ms": 20.0, "prompt_tokens": 220, "output_tokens": 95}

        if operation == "generate_report":
            return {
                "overall_score": 86.0,
                "accuracy_avg": 88.0,
                "communication_avg": 84.0,
                "strong_areas": ["Python", "SQL"],
                "weak_areas": ["MVCC Isolation"],
                "recommended_questions": ["Explain PostgreSQL isolation levels."],
                "learning_roadmap": ["Review transaction isolation & locking"],
                "hiring_recommendation": "Hire",
            }, {"model": settings.GEMINI_MODEL, "latency_ms": 14.0, "prompt_tokens": 180, "output_tokens": 75}

        return {}, {"model": settings.GEMINI_MODEL, "latency_ms": 10.0, "prompt_tokens": 50, "output_tokens": 20}

    def fake_generate_text(prompt: str, operation: str = "generate_text"):
        captured_prompts.append({"operation": operation, "prompt": prompt})
        lower = prompt.lower()
        # Grounded response reflecting ONLY context present before === QUESTION ===
        context_part = prompt.split("=== QUESTION ===")[0].lower()
        question_part = prompt.split("=== QUESTION ===")[-1].lower()
        if "rust" in question_part or "haskell" in question_part:
            if "rust" not in context_part and "haskell" not in context_part:
                return (
                    "Those skills (Rust/Haskell) are not found in the uploaded resume context.",
                    {"model": settings.GEMINI_MODEL, "latency_ms": 9.0, "prompt_tokens": 120, "output_tokens": 20},
                )
        found_langs = [lang for lang in ["Java", "Python", "SQL", "Go"] if lang.lower() in context_part]
        if found_langs:
            return (
                f"Based on the retrieved resume context, the candidate knows: {', '.join(found_langs)}.",
                {"model": settings.GEMINI_MODEL, "latency_ms": 10.0, "prompt_tokens": 130, "output_tokens": 25},
            )
        return (
            "No matching information found in the uploaded documents.",
            {"model": settings.GEMINI_MODEL, "latency_ms": 8.0, "prompt_tokens": 100, "output_tokens": 15},
        )

    monkeypatch.setattr(llm_service, "generate_json", fake_generate_json)
    monkeypatch.setattr(llm_service, "generate_text", fake_generate_text)

    with TestClient(app) as client:
        yield {
            "client": client,
            "db_session_factory": TestingSessionLocal,
            "chroma_dir": str(chroma_dir),
            "vector_store": test_vs,
            "captured_prompts": captured_prompts,
        }

    app.dependency_overrides.clear()
    test_engine.dispose()
