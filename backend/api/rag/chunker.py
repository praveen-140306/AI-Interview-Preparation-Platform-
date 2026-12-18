import hashlib
import math
from typing import List, Dict, Any, Optional, Tuple


def compute_content_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def chunk_document_text(
    text: str,
    user_id: str,
    doc_id: str,
    doc_type: str,
    source: str,
    chunk_size: int = 400,
    chunk_overlap: int = 80,
    pages: Optional[List[Tuple[int, str]]] = None,
) -> List[Dict[str, Any]]:
    if not user_id:
        raise ValueError("user_id is required when chunking documents")

    chunk_size = max(50, chunk_size)
    chunk_overlap = max(0, min(chunk_overlap, chunk_size - 1))
    step = max(1, chunk_size - chunk_overlap)

    chunks: List[Dict[str, Any]] = []
    chunk_idx = 0

    if pages:
        page_segments = pages
    else:
        words = text.split()
        if not words:
            return []
        page_segments = [(1, text)]

    # Build word stream tracking each word's real page number
    tagged_words: List[Tuple[str, int]] = []
    for page_num, page_text in page_segments:
        for word in page_text.split():
            tagged_words.append((word, page_num))

    if not tagged_words:
        return []

    for i in range(0, len(tagged_words), step):
        window = tagged_words[i : i + chunk_size]
        content = " ".join(w for w, _ in window).strip()
        if not content:
            continue

        page_num = window[0][1] if pages else (math.floor(i / 250) + 1)
        chunk_id = f"{user_id}:{doc_id}:chunk_{chunk_idx}"
        label = "Resume" if doc_type == "resume" else "Job Description"
        citation_source = f"{source} ({label}, Page {page_num}, Chunk {chunk_idx + 1})"

        chunks.append(
            {
                "chunk_id": chunk_id,
                "user_id": user_id,
                "document_id": doc_id,
                "document_type": doc_type,
                "source": source,
                "content": content,
                "content_hash": compute_content_hash(content),
                "page_number": page_num,
                "word_count": len(window),
                "citation_source": citation_source,
            }
        )
        chunk_idx += 1

        if i + chunk_size >= len(tagged_words):
            break

    return chunks
