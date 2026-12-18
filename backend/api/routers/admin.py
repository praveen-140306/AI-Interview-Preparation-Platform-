from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.api.auth.jwt import require_admin
from backend.api.core.config import settings
from backend.api.database.session import get_db, engine
from backend.api.models.models import (
    User,
    Resume,
    JobDescription,
    InterviewSession,
    AIEventLog,
)
from backend.api.rag.vectorstore import vector_store_service
from backend.api.schemas.schemas import RagPlaygroundRequest, RagPlaygroundResponse
from backend.api.services.llm_service import llm_service, AIServiceError
from backend.api.services.telemetry import record_ai_event

router = APIRouter(prefix="/admin", tags=["Admin Monitoring"])


@router.get("/monitor")
def get_admin_system_monitor(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    # 1. Database Health & Counts (aggregate metrics only - no private user content)
    db_status = "connected"
    db_error = None
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        db_status = "error"
        db_error = str(exc)

    user_count = db.query(User).count()
    resume_count = db.query(Resume).count()
    jd_count = db.query(JobDescription).count()
    session_count = db.query(InterviewSession).count()

    # 2. Vector Store (ChromaDB) Status
    chroma_stats = vector_store_service.get_stats()
    llm_snapshot = llm_service.get_status_snapshot()

    # 3. Recent AI & Retrieval Telemetry (no private text stored in AIEventLog)
    recent_logs = (
        db.query(AIEventLog)
        .order_by(AIEventLog.created_at.desc())
        .limit(20)
        .all()
    )

    latest_retrieval = next((l for l in recent_logs if l.operation == "retrieval"), None)
    latest_llm = next(
        (l for l in recent_logs if l.operation in {"generate_questions", "evaluate_answer", "generate_report", "ats_analysis", "rag_playground"}),
        None,
    )
    error_logs = [
        {
            "id": l.id,
            "operation": l.operation,
            "model_name": l.model_name,
            "error_message": l.error_message,
            "created_at": l.created_at.isoformat(),
        }
        for l in recent_logs
        if l.status == "error"
    ][:10]

    return {
        "rag_monitoring": {
            "total_processed_documents": resume_count + jd_count,
            "total_stored_chunks": chroma_stats.get("total_chunks", 0),
            "distinct_vector_documents": chroma_stats.get("total_documents", 0),
            "embedding_model": settings.GEMINI_EMBEDDING_MODEL,
            "embedding_dimension": llm_snapshot.get("embedding_dimension"),
            "vector_db_status": chroma_stats.get("status"),
            "vector_db_error": chroma_stats.get("error"),
            "collection_name": chroma_stats.get("collection_name"),
            "retrieval_latency_ms": latest_retrieval.latency_ms if latest_retrieval else None,
            "retrieved_chunk_count": latest_retrieval.retrieved_chunk_count if latest_retrieval else 0,
            "retrieved_document_ids": latest_retrieval.retrieved_doc_ids if latest_retrieval else [],
            "similarity_scores": latest_retrieval.similarity_scores if latest_retrieval else [],
            "gemini_configured": llm_snapshot.get("gemini_configured"),
            "gemini_model": settings.GEMINI_MODEL,
            "gemini_response_status": latest_llm.status if latest_llm else llm_snapshot.get("last_llm_status"),
            "llm_response_latency_ms": latest_llm.latency_ms if latest_llm else llm_snapshot.get("last_llm_latency_ms"),
        },
        "database_monitoring": {
            "connection_status": db_status,
            "database_type": engine.dialect.name,
            "users_count": user_count,
            "resumes_count": resume_count,
            "job_descriptions_count": jd_count,
            "interview_sessions_count": session_count,
            "database_error": db_error,
            "recent_ai_errors": error_logs,
        },
        "recent_events": [
            {
                "id": l.id,
                "operation": l.operation,
                "model_name": l.model_name,
                "status": l.status,
                "latency_ms": l.latency_ms,
                "retrieved_chunk_count": l.retrieved_chunk_count,
                "retrieved_doc_ids": l.retrieved_doc_ids,
                "similarity_scores": l.similarity_scores,
                "prompt_tokens": l.prompt_tokens,
                "output_tokens": l.output_tokens,
                "error_message": l.error_message,
                "created_at": l.created_at.isoformat(),
            }
            for l in recent_logs
        ],
    }


@router.post("/rag-playground", response_model=RagPlaygroundResponse)
def run_rag_playground(
    payload: RagPlaygroundRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Developer RAG testing endpoint scoped strictly to the admin user's own uploaded documents."""
    try:
        retrieval = vector_store_service.search_top_k(
            query=payload.question,
            user_id=admin_user.id,
            doc_type_filter=payload.doc_type_filter,
            top_k=payload.top_k,
        )
    except AIServiceError as exc:
        record_ai_event(
            db=db,
            operation="retrieval",
            model_name=settings.GEMINI_EMBEDDING_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    chunks = retrieval["results"]
    record_ai_event(
        db=db,
        operation="retrieval",
        model_name=settings.GEMINI_EMBEDDING_MODEL,
        status="success",
        latency_ms=retrieval["latency_ms"],
        retrieved_chunk_count=len(chunks),
        retrieved_doc_ids=retrieval["doc_ids"],
        similarity_scores=retrieval["scores"],
    )

    if chunks:
        context_str = "\n\n".join(
            f"[Source: {c['citation_source']} | Doc: {c['document_id']} | Score: {c['similarity_score']}]\n{c['content']}"
            for c in chunks
        )
    else:
        context_str = "[No matching chunks found in your uploaded documents.]"

    prompt = f"""You are a precise RAG verification assistant.
Answer the user's question using ONLY the RETRIEVED CONTEXT below.
If the requested information or skill is NOT present in the retrieved context, explicitly state that it is not mentioned in the uploaded documents—NEVER invent facts.

=== RETRIEVED CONTEXT ===
{context_str}

=== QUESTION ===
{payload.question}"""

    try:
        answer_text, ai_meta = llm_service.generate_text(prompt, operation="rag_playground")
        record_ai_event(
            db=db,
            operation="rag_playground",
            model_name=ai_meta.get("model"),
            status="success",
            latency_ms=ai_meta.get("latency_ms"),
            retrieved_chunk_count=len(chunks),
            retrieved_doc_ids=retrieval["doc_ids"],
            similarity_scores=retrieval["scores"],
            prompt_tokens=ai_meta.get("prompt_tokens"),
            output_tokens=ai_meta.get("output_tokens"),
        )
    except AIServiceError as exc:
        record_ai_event(
            db=db,
            operation="rag_playground",
            model_name=settings.GEMINI_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    return RagPlaygroundResponse(
        question=payload.question,
        retrieval_latency_ms=retrieval["latency_ms"],
        llm_latency_ms=ai_meta.get("latency_ms") or 0.0,
        model_used=ai_meta.get("model") or settings.GEMINI_MODEL,
        embedding_model=settings.GEMINI_EMBEDDING_MODEL,
        retrieved_chunks=[
            {
                "chunk_id": c["chunk_id"],
                "document_id": c["document_id"],
                "document_type": c["document_type"],
                "source": c["source"],
                "page_number": c["page_number"],
                "citation_source": c["citation_source"],
                "similarity_score": c["similarity_score"],
                "content": c["content"],
            }
            for c in chunks
        ],
        context_passed_to_gemini=context_str,
        final_answer=answer_text,
    )
