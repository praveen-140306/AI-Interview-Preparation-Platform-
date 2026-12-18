import os
import time
from typing import Any, Callable, Dict, List, Optional, Tuple

from backend.api.core.config import settings
from backend.api.core.logging import logger
from backend.api.services.llm_service import llm_service


class VectorStoreService:
    """Persistent ChromaDB vector store with strict per-user metadata isolation."""

    def __init__(
        self,
        persist_dir: Optional[str] = None,
        collection_name: Optional[str] = None,
        embed_fn: Optional[Callable[[List[str], str], Tuple[List[List[float]], Dict[str, Any]]]] = None,
    ):
        self.persist_dir = persist_dir or settings.CHROMA_PERSIST_DIR
        self.collection_name = collection_name or settings.CHROMA_COLLECTION_NAME
        self._custom_embed_fn = embed_fn
        self._client = None
        self._collection = None
        self._init_error: Optional[str] = None
        self._init_chroma()

    def _init_chroma(self) -> None:
        try:
            import chromadb

            os.makedirs(self.persist_dir, exist_ok=True)
            self._client = chromadb.PersistentClient(path=self.persist_dir)
            self._collection = self._client.get_or_create_collection(
                name=self.collection_name,
                metadata={"hnsw:space": "cosine"},
            )
            self._init_error = None
        except Exception as exc:
            logger.error(f"Failed to initialize ChromaDB at {self.persist_dir}: {exc}")
            self._client = None
            self._collection = None
            self._init_error = str(exc)

    def _ensure_collection(self):
        if self._collection is None:
            self._init_chroma()
        if self._collection is None:
            raise RuntimeError(f"ChromaDB is unavailable: {self._init_error or 'unknown error'}")
        return self._collection

    def _embed_documents(self, texts: List[str]) -> Tuple[List[List[float]], Dict[str, Any]]:
        if self._custom_embed_fn is not None:
            return self._custom_embed_fn(texts, "RETRIEVAL_DOCUMENT")
        return llm_service.embed_texts(texts, task_type="RETRIEVAL_DOCUMENT")

    def _embed_query(self, query: str) -> Tuple[List[float], Dict[str, Any]]:
        if self._custom_embed_fn is not None:
            vecs, meta = self._custom_embed_fn([query], "RETRIEVAL_QUERY")
            return vecs[0], meta
        return llm_service.embed_query(query)

    def delete_document_chunks(
        self,
        user_id: str,
        document_id: Optional[str] = None,
        document_type: Optional[str] = None,
    ) -> int:
        if not user_id:
            raise ValueError("user_id is required to delete chunks")
        collection = self._ensure_collection()

        clauses: List[Dict[str, Any]] = [{"user_id": user_id}]
        if document_id:
            clauses.append({"document_id": document_id})
        if document_type:
            clauses.append({"document_type": document_type})

        where_filter: Dict[str, Any] = clauses[0] if len(clauses) == 1 else {"$and": clauses}
        existing = collection.get(where=where_filter, include=[])
        ids_to_delete = existing.get("ids") or []
        if ids_to_delete:
            collection.delete(ids=ids_to_delete)
        return len(ids_to_delete)

    def upsert_document_chunks(
        self,
        chunks: List[Dict[str, Any]],
        replace_doc_type: bool = True,
    ) -> Dict[str, Any]:
        if not chunks:
            return {"stored_count": 0, "reused_embeddings": 0, "embedding_meta": {}}

        collection = self._ensure_collection()
        user_id = chunks[0]["user_id"]
        doc_id = chunks[0]["document_id"]
        doc_type = chunks[0]["document_type"]

        # Fetch existing chunks for this user/doc_type to reuse unchanged embeddings & clean stale chunks
        existing_where: Dict[str, Any] = (
            {"$and": [{"user_id": user_id}, {"document_type": doc_type}]}
            if replace_doc_type
            else {"$and": [{"user_id": user_id}, {"document_id": doc_id}]}
        )
        existing_records = collection.get(
            where=existing_where,
            include=["metadatas", "embeddings"],
        )

        hash_to_embedding: Dict[str, List[float]] = {}
        old_ids = existing_records.get("ids")
        if old_ids is None:
            old_ids = []
        old_metas = existing_records.get("metadatas")
        if old_metas is None:
            old_metas = []
        old_embs = existing_records.get("embeddings")
        if old_embs is None:
            old_embs = []

        for idx, meta in enumerate(old_metas):
            if meta and meta.get("content_hash") and idx < len(old_embs) and old_embs[idx] is not None:
                hash_to_embedding[meta["content_hash"]] = [float(x) for x in old_embs[idx]]

        # Delete previous chunks for this user+doc_type (or document_id) before upserting new set
        if len(old_ids) > 0:
            collection.delete(ids=list(old_ids))

        texts_to_embed: List[str] = []
        indices_to_embed: List[int] = []
        chunk_embeddings: List[Optional[List[float]]] = [None] * len(chunks)
        reused = 0

        for idx, chunk in enumerate(chunks):
            c_hash = chunk.get("content_hash")
            if c_hash and c_hash in hash_to_embedding:
                chunk_embeddings[idx] = hash_to_embedding[c_hash]
                reused += 1
            else:
                indices_to_embed.append(idx)
                texts_to_embed.append(chunk["content"])

        embed_meta: Dict[str, Any] = {"cache_hits": reused}
        if texts_to_embed:
            new_vecs, embed_meta = self._embed_documents(texts_to_embed)
            for pos, orig_idx in enumerate(indices_to_embed):
                chunk_embeddings[orig_idx] = new_vecs[pos]

        ids = [c["chunk_id"] for c in chunks]
        documents = [c["content"] for c in chunks]
        metadatas = [
            {
                "user_id": c["user_id"],
                "document_id": c["document_id"],
                "document_type": c["document_type"],
                "source": c["source"],
                "chunk_id": c["chunk_id"],
                "content_hash": c.get("content_hash", ""),
                "page_number": int(c.get("page_number", 1)),
                "word_count": int(c.get("word_count", 0)),
                "citation_source": c.get("citation_source", ""),
            }
            for c in chunks
        ]
        embeddings = [vec for vec in chunk_embeddings if vec is not None]

        collection.upsert(
            ids=ids,
            documents=documents,
            metadatas=metadatas,
            embeddings=embeddings,
        )

        return {
            "stored_count": len(ids),
            "reused_embeddings": reused,
            "embedding_meta": embed_meta,
        }

    def search_top_k(
        self,
        query: str,
        user_id: str,
        doc_type_filter: str = "both",  # both | resume | job_description
        top_k: int = 5,
    ) -> Dict[str, Any]:
        if not user_id:
            raise ValueError("user_id is required for user-isolated vector retrieval")
        if doc_type_filter == "llm_only":
            return {"results": [], "latency_ms": 0.0, "doc_ids": [], "scores": []}

        collection = self._ensure_collection()
        t0 = time.perf_counter()

        where_clause: Dict[str, Any]
        if doc_type_filter in {"resume", "job_description"}:
            where_clause = {"$and": [{"user_id": user_id}, {"document_type": doc_type_filter}]}
        else:
            where_clause = {"user_id": user_id}

        # Count matching documents for this user so n_results never exceeds available chunks
        matching = collection.get(where=where_clause, include=[])
        available_count = len(matching.get("ids") or [])
        if available_count == 0:
            latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            return {"results": [], "latency_ms": latency_ms, "doc_ids": [], "scores": []}

        query_vec, _ = self._embed_query(query)
        n_results = min(max(1, top_k), available_count)

        raw = collection.query(
            query_embeddings=[query_vec],
            n_results=n_results,
            where=where_clause,
            include=["documents", "metadatas", "distances"],
        )

        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        raw_ids = raw.get("ids")
        raw_docs = raw.get("documents")
        raw_metas = raw.get("metadatas")
        raw_distances = raw.get("distances")

        ids = list(raw_ids[0]) if raw_ids is not None and len(raw_ids) > 0 else []
        docs = list(raw_docs[0]) if raw_docs is not None and len(raw_docs) > 0 else []
        metas = list(raw_metas[0]) if raw_metas is not None and len(raw_metas) > 0 else []
        distances = list(raw_distances[0]) if raw_distances is not None and len(raw_distances) > 0 else []

        results: List[Dict[str, Any]] = []
        doc_ids: List[str] = []
        scores: List[float] = []

        for idx, chunk_id in enumerate(ids):
            meta = metas[idx] if idx < len(metas) and metas[idx] else {}
            # Defensive ownership assertion
            if meta.get("user_id") != user_id:
                continue
            content = docs[idx] if idx < len(docs) else ""
            dist = float(distances[idx]) if idx < len(distances) else 1.0
            similarity = round(max(0.0, min(1.0, 1.0 - dist)), 4)

            doc_id = meta.get("document_id", "")
            if doc_id and doc_id not in doc_ids:
                doc_ids.append(doc_id)
            scores.append(similarity)

            results.append(
                {
                    "chunk_id": chunk_id,
                    "document_id": doc_id,
                    "document_type": meta.get("document_type", ""),
                    "source": meta.get("source", ""),
                    "page_number": meta.get("page_number", 1),
                    "citation_source": meta.get("citation_source", ""),
                    "content": content,
                    "snippet": content[:320] + ("..." if len(content) > 320 else ""),
                    "similarity_score": similarity,
                }
            )

        return {
            "results": results,
            "latency_ms": latency_ms,
            "doc_ids": doc_ids,
            "scores": scores,
        }

    def get_stats(self) -> Dict[str, Any]:
        try:
            collection = self._ensure_collection()
            total_chunks = collection.count()
            all_meta = collection.get(include=["metadatas"]).get("metadatas") or []
            distinct_docs = {m.get("document_id") for m in all_meta if m and m.get("document_id")}
            return {
                "status": "connected",
                "persist_dir": self.persist_dir,
                "collection_name": self.collection_name,
                "total_chunks": total_chunks,
                "total_documents": len(distinct_docs),
                "error": None,
            }
        except Exception as exc:
            return {
                "status": "error",
                "persist_dir": self.persist_dir,
                "collection_name": self.collection_name,
                "total_chunks": 0,
                "total_documents": 0,
                "error": str(exc),
            }


vector_store_service = VectorStoreService()
