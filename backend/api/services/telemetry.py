from typing import List, Optional
from sqlalchemy.orm import Session
from backend.api.models.models import AIEventLog
from backend.api.core.logging import logger


def record_ai_event(
    db: Session,
    operation: str,
    model_name: Optional[str],
    status: str,
    latency_ms: Optional[float] = None,
    retrieved_chunk_count: Optional[int] = None,
    retrieved_doc_ids: Optional[List[str]] = None,
    similarity_scores: Optional[List[float]] = None,
    prompt_tokens: Optional[int] = None,
    output_tokens: Optional[int] = None,
    error_message: Optional[str] = None,
) -> None:
    try:
        event = AIEventLog(
            operation=operation,
            model_name=model_name,
            status=status,
            latency_ms=latency_ms,
            retrieved_chunk_count=retrieved_chunk_count,
            retrieved_doc_ids=retrieved_doc_ids,
            similarity_scores=similarity_scores,
            prompt_tokens=prompt_tokens,
            output_tokens=output_tokens,
            error_message=(error_message[:500] if error_message else None),
        )
        db.add(event)
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.warning(f"Failed to persist AIEventLog ({operation}): {exc}")
