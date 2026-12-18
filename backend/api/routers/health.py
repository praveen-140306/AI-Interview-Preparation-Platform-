from fastapi import APIRouter
from sqlalchemy import text
from backend.api.core.config import settings
from backend.api.database.session import engine
from backend.api.rag.vectorstore import vector_store_service
from backend.api.services.llm_service import llm_service

router = APIRouter(tags=["Health & Status"])


@router.get("/health")
def health_check():
    db_ok = True
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    chroma_stats = vector_store_service.get_stats()

    return {
        "status": "healthy" if db_ok and chroma_stats["status"] == "connected" else "degraded",
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENV,
        "database": "connected" if db_ok else "error",
        "vector_store": chroma_stats["status"],
        "gemini_configured": llm_service.is_configured,
    }
