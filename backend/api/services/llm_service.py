import hashlib
import json
import re
import time
from collections import OrderedDict
from typing import Any, Dict, List, Optional, Tuple

from backend.api.core.config import settings
from backend.api.core.logging import logger, log_ai_telemetry


class AIServiceError(Exception):
    """Raised when Gemini API is unconfigured, times out, hits rate limits, or returns invalid output."""

    def __init__(self, message: str, status_code: int = 503, error_code: str = "AI_SERVICE_ERROR"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


class LLMService:
    def __init__(self):
        self._client = None
        self._embedding_cache: OrderedDict[str, List[float]] = OrderedDict()
        self._max_cache_size = 512
        self._embedding_dim: Optional[int] = None
        self._last_status: Dict[str, Any] = {
            "gemini_configured": False,
            "generation_model": settings.GEMINI_MODEL,
            "embedding_model": settings.GEMINI_EMBEDDING_MODEL,
            "embedding_dimension": None,
            "last_llm_status": "not_called",
            "last_llm_latency_ms": None,
            "last_embedding_status": "not_called",
            "last_embedding_latency_ms": None,
            "last_error": None,
        }
        self._init_client()

    @staticmethod
    def _is_valid_api_key(key: str) -> bool:
        cleaned = (key or "").strip()
        if not cleaned:
            return False
        placeholders = {
            "your-gemini-api-key-here",
            "aizasy_placeholder_key",
            "replace-me",
        }
        return cleaned.lower() not in placeholders

    def _init_client(self) -> None:
        if not self._is_valid_api_key(settings.GEMINI_API_KEY):
            self._client = None
            self._last_status["gemini_configured"] = False
            return

        try:
            from google import genai
            from google.genai import types

            timeout_ms = max(5000, settings.GEMINI_TIMEOUT_SECONDS * 1000)
            self._client = genai.Client(
                api_key=settings.GEMINI_API_KEY.strip(),
                http_options=types.HttpOptions(timeout=timeout_ms),
            )
            self._last_status["gemini_configured"] = True
        except Exception as exc:
            logger.error(f"Failed to initialize Google GenAI client: {exc}")
            self._client = None
            self._last_status["gemini_configured"] = False
            self._last_status["last_error"] = str(exc)

    def refresh_client(self) -> None:
        self._init_client()

    @property
    def is_configured(self) -> bool:
        return self._client is not None

    def get_status_snapshot(self) -> Dict[str, Any]:
        return {
            **self._last_status,
            "generation_model": settings.GEMINI_MODEL,
            "embedding_model": settings.GEMINI_EMBEDDING_MODEL,
            "gemini_configured": self.is_configured,
            "embedding_dimension": self._embedding_dim,
        }

    def _cache_get(self, key: str) -> Optional[List[float]]:
        if key in self._embedding_cache:
            self._embedding_cache.move_to_end(key)
            return self._embedding_cache[key]
        return None

    def _cache_set(self, key: str, vec: List[float]) -> None:
        self._embedding_cache[key] = vec
        self._embedding_cache.move_to_end(key)
        if len(self._embedding_cache) > self._max_cache_size:
            self._embedding_cache.popitem(last=False)

    @staticmethod
    def _extract_json_payload(raw_text: str) -> Any:
        text = (raw_text or "").strip()
        if not text:
            raise ValueError("Empty response from Gemini")
        # Strip markdown code fences if present
        fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", text, re.DOTALL | re.IGNORECASE)
        if fence_match:
            text = fence_match.group(1).strip()
        return json.loads(text)

    @staticmethod
    def _is_rate_limit_error(exc: Exception) -> bool:
        msg = str(exc).lower()
        return "429" in msg or "rate limit" in msg or "resource_exhausted" in msg or "quota" in msg

    @staticmethod
    def _is_timeout_error(exc: Exception) -> bool:
        msg = str(exc).lower()
        return "timeout" in msg or "timed out" in msg or "deadline" in msg

    @staticmethod
    def _is_server_error(exc: Exception) -> bool:
        msg = str(exc).lower()

        return any(
            code in msg
            for code in ["500", "502", "503", "504"]
        )

    @classmethod
    def _is_retryable_error(cls, exc: Exception) -> bool:
        return (
            cls._is_rate_limit_error(exc)
            or cls._is_timeout_error(exc)
            or cls._is_server_error(exc)
        )

    @classmethod
    def _get_status_code(cls, exc: Exception) -> int:
        if cls._is_rate_limit_error(exc):
            return 429

        if cls._is_timeout_error(exc):
            return 504

        match = re.search(r"\b(500|502|503|504)\b", str(exc))

        if match:
            return int(match.group(1))

        return 503

    def _ensure_client(self) -> Any:
        if not self._client:
            self._init_client()
        if not self._client:
            raise AIServiceError(
                "Gemini API key is not configured. Set GEMINI_API_KEY in .env to enable AI generation and semantic embeddings.",
                status_code=503,
                error_code="GEMINI_NOT_CONFIGURED",
            )
        return self._client

    def embed_texts(self, texts: List[str], task_type: str = "RETRIEVAL_DOCUMENT") -> Tuple[List[List[float]], Dict[str, Any]]:
        if not texts:
            return [], {"model": settings.GEMINI_EMBEDDING_MODEL, "latency_ms": 0.0, "cache_hits": 0}

        client = self._ensure_client()
        from google.genai import types

        results: List[Optional[List[float]]] = [None] * len(texts)
        uncached_indices: List[int] = []
        uncached_texts: List[str] = []
        cache_hits = 0

        for idx, txt in enumerate(texts):
            cache_key = hashlib.sha256(f"{settings.GEMINI_EMBEDDING_MODEL}:{task_type}:{txt}".encode("utf-8")).hexdigest()
            cached = self._cache_get(cache_key)
            if cached is not None:
                results[idx] = cached
                cache_hits += 1
            else:
                uncached_indices.append(idx)
                uncached_texts.append(txt[:8000])

        total_latency_ms = 0.0
        model_used = settings.GEMINI_EMBEDDING_MODEL

        if uncached_texts:
            last_exc: Optional[Exception] = None
            candidate_models = [settings.GEMINI_EMBEDDING_MODEL]
            if settings.GEMINI_EMBEDDING_MODEL != "text-embedding-004":
                candidate_models.append("text-embedding-004")

            for model_name in candidate_models:
                for attempt in range(settings.GEMINI_MAX_RETRIES + 1):
                    t0 = time.perf_counter()
                    try:
                        resp = client.models.embed_content(
                            model=model_name,
                            contents=uncached_texts,
                            config=types.EmbedContentConfig(task_type=task_type),
                        )
                        latency_ms = (time.perf_counter() - t0) * 1000.0
                        total_latency_ms += latency_ms

                        embeddings_obj = getattr(resp, "embeddings", None)
                        if not embeddings_obj and getattr(resp, "embedding", None):
                            embeddings_obj = [resp.embedding]

                        if not embeddings_obj or len(embeddings_obj) != len(uncached_texts):
                            raise ValueError(
                                f"Expected {len(uncached_texts)} embeddings from {model_name}, got {len(embeddings_obj or [])}"
                            )

                        for local_idx, emb in enumerate(embeddings_obj):
                            vec = [float(v) for v in emb.values]
                            if not vec:
                                raise ValueError(f"Empty embedding vector returned by {model_name}")
                            if self._embedding_dim is None:
                                self._embedding_dim = len(vec)
                            elif len(vec) != self._embedding_dim:
                                raise ValueError(
                                    f"Embedding dimension mismatch: expected {self._embedding_dim}, got {len(vec)}"
                                )

                            orig_idx = uncached_indices[local_idx]
                            results[orig_idx] = vec
                            cache_key = hashlib.sha256(
                                f"{settings.GEMINI_EMBEDDING_MODEL}:{task_type}:{texts[orig_idx]}".encode("utf-8")
                            ).hexdigest()
                            self._cache_set(cache_key, vec)

                        model_used = model_name
                        self._last_status["last_embedding_status"] = "success"
                        self._last_status["last_embedding_latency_ms"] = round(latency_ms, 2)
                        self._last_status["last_error"] = None
                        log_ai_telemetry("embed_texts", model_used, latency_ms, "success")
                        last_exc = None
                        break
                    except Exception as exc:
                        latency_ms = (time.perf_counter() - t0) * 1000.0
                        total_latency_ms += latency_ms
                        last_exc = exc
                        log_ai_telemetry("embed_texts", model_name, latency_ms, "error", error=str(exc))
                        if attempt < settings.GEMINI_MAX_RETRIES and (self._is_rate_limit_error(exc) or self._is_timeout_error(exc)):
                            time.sleep(min(2.0 * (attempt + 1), 5.0))
                            continue
                        break
                if last_exc is None:
                    break

            if last_exc is not None:
                self._last_status["last_embedding_status"] = "error"
                self._last_status["last_error"] = str(last_exc)
                status_code = 429 if self._is_rate_limit_error(last_exc) else 504 if self._is_timeout_error(last_exc) else 503
                raise AIServiceError(
                    f"Semantic embedding generation failed ({model_used}): {last_exc}",
                    status_code=status_code,
                    error_code="EMBEDDING_FAILED",
                )

        final_vectors = [vec for vec in results if vec is not None]
        return final_vectors, {
            "model": model_used,
            "latency_ms": round(total_latency_ms, 2),
            "cache_hits": cache_hits,
            "dimension": self._embedding_dim,
        }

    def embed_query(self, query: str) -> Tuple[List[float], Dict[str, Any]]:
        vectors, meta = self.embed_texts([query], task_type="RETRIEVAL_QUERY")
        return vectors[0], meta

    def generate_json(self, prompt: str, operation: str = "generate_json") -> Tuple[Any, Dict[str, Any]]:
        client = self._ensure_client()
        from google.genai import types

        last_exc: Optional[Exception] = None
        for attempt in range(settings.GEMINI_MAX_RETRIES + 1):
            t0 = time.perf_counter()
            try:
                response = client.models.generate_content(
                    model=settings.GEMINI_MODEL,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                    ),
                )
                latency_ms = (time.perf_counter() - t0) * 1000.0
                usage = getattr(response, "usage_metadata", None)
                prompt_tokens = getattr(usage, "prompt_token_count", None) if usage else None
                output_tokens = getattr(usage, "candidates_token_count", None) if usage else None

                parsed = self._extract_json_payload(getattr(response, "text", "") or "")
                self._last_status["last_llm_status"] = "success"
                self._last_status["last_llm_latency_ms"] = round(latency_ms, 2)
                self._last_status["last_error"] = None

                log_ai_telemetry(
                    operation=operation,
                    model=settings.GEMINI_MODEL,
                    latency_ms=latency_ms,
                    status="success",
                    prompt_tokens=prompt_tokens,
                    output_tokens=output_tokens,
                )
                return parsed, {
                    "model": settings.GEMINI_MODEL,
                    "latency_ms": round(latency_ms, 2),
                    "prompt_tokens": prompt_tokens,
                    "output_tokens": output_tokens,
                }
            except Exception as exc:
                latency_ms = (time.perf_counter() - t0) * 1000.0
                last_exc = exc
                log_ai_telemetry(
                    operation=operation,
                    model=settings.GEMINI_MODEL,
                    latency_ms=latency_ms,
                    status="error",
                    error=str(exc),
                )
                if attempt < settings.GEMINI_MAX_RETRIES and (self._is_rate_limit_error(exc) or self._is_timeout_error(exc)):
                    time.sleep(min(2.0 * (attempt + 1), 5.0))
                    continue
                break

        self._last_status["last_llm_status"] = "error"
        self._last_status["last_error"] = str(last_exc)
        status_code = 429 if self._is_rate_limit_error(last_exc) else 504 if self._is_timeout_error(last_exc) else 503
        raise AIServiceError(
            f"Gemini AI request failed ({operation}): {last_exc}",
            status_code=status_code,
            error_code="GEMINI_GENERATION_FAILED",
        )

    def generate_text(self, prompt: str, operation: str = "generate_text") -> Tuple[str, Dict[str, Any]]:
        client = self._ensure_client()
        from google.genai import types

        last_exc: Optional[Exception] = None
        for attempt in range(settings.GEMINI_MAX_RETRIES + 1):
            t0 = time.perf_counter()
            try:
                response = client.models.generate_content(
                    model=settings.GEMINI_MODEL,
                    contents=prompt,
                )
                latency_ms = (time.perf_counter() - t0) * 1000.0
                usage = getattr(response, "usage_metadata", None)
                prompt_tokens = getattr(usage, "prompt_token_count", None) if usage else None
                output_tokens = getattr(usage, "candidates_token_count", None) if usage else None

                text = (getattr(response, "text", "") or "").strip()
                if not text:
                    raise ValueError("Empty text response from Gemini")

                self._last_status["last_llm_status"] = "success"
                self._last_status["last_llm_latency_ms"] = round(latency_ms, 2)
                self._last_status["last_error"] = None

                log_ai_telemetry(
                    operation=operation,
                    model=settings.GEMINI_MODEL,
                    latency_ms=latency_ms,
                    status="success",
                    prompt_tokens=prompt_tokens,
                    output_tokens=output_tokens,
                )
                return text, {
                    "model": settings.GEMINI_MODEL,
                    "latency_ms": round(latency_ms, 2),
                    "prompt_tokens": prompt_tokens,
                    "output_tokens": output_tokens,
                }
            except Exception as exc:
                latency_ms = (time.perf_counter() - t0) * 1000.0
                last_exc = exc
                log_ai_telemetry(
                    operation=operation,
                    model=settings.GEMINI_MODEL,
                    latency_ms=latency_ms,
                    status="error",
                    error=str(exc),
                )
                if attempt < settings.GEMINI_MAX_RETRIES and (self._is_rate_limit_error(exc) or self._is_timeout_error(exc)):
                    time.sleep(min(2.0 * (attempt + 1), 5.0))
                    continue
                break

        self._last_status["last_llm_status"] = "error"
        self._last_status["last_error"] = str(last_exc)
        status_code = 429 if self._is_rate_limit_error(last_exc) else 504 if self._is_timeout_error(last_exc) else 503
        raise AIServiceError(
            f"Gemini AI request failed ({operation}): {last_exc}",
            status_code=status_code,
            error_code="GEMINI_GENERATION_FAILED",
        )


llm_service = LLMService()
