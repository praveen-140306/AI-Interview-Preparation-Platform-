from types import SimpleNamespace
import pytest

from backend.api.core.config import settings
from backend.api.services.llm_service import AIServiceError, LLMService


def test_default_gemini_model_is_configured():
    assert settings.GEMINI_MODEL == "gemini-3.5-flash-lite"


def test_generate_json_uses_central_model_without_custom_sampling_params(monkeypatch):
    captured_calls = []

    class FakeModels:
        def generate_content(self, **kwargs):
            captured_calls.append(kwargs)
            return SimpleNamespace(
                text='{"ok": true, "skills_extracted": ["Python", "FastAPI"]}',
                usage_metadata=SimpleNamespace(prompt_token_count=42, candidates_token_count=18),
            )

    fake_client = SimpleNamespace(models=FakeModels())
    service = LLMService()
    monkeypatch.setattr(service, "_client", fake_client)

    parsed, meta = service.generate_json("Extract skills as JSON", operation="resume_analysis")

    assert parsed["ok"] is True
    assert meta["model"] == settings.GEMINI_MODEL
    assert len(captured_calls) == 1

    call = captured_calls[0]
    assert call["model"] == settings.GEMINI_MODEL
    cfg = call["config"]
    assert cfg.response_mime_type == "application/json"
    # Verify no unsupported custom sampling or penalty parameters are sent
    assert cfg.temperature is None
    assert cfg.top_p is None
    assert cfg.top_k is None
    assert cfg.presence_penalty is None
    assert cfg.frequency_penalty is None


def test_generate_text_uses_central_model_without_custom_sampling_params(monkeypatch):
    captured_calls = []

    class FakeModels:
        def generate_content(self, **kwargs):
            captured_calls.append(kwargs)
            return SimpleNamespace(
                text="Grounded answer from context.",
                usage_metadata=SimpleNamespace(prompt_token_count=30, candidates_token_count=10),
            )

    fake_client = SimpleNamespace(models=FakeModels())
    service = LLMService()
    monkeypatch.setattr(service, "_client", fake_client)

    text, meta = service.generate_text("Answer from context", operation="rag_playground")

    assert text == "Grounded answer from context."
    assert meta["model"] == settings.GEMINI_MODEL
    assert len(captured_calls) == 1
    assert captured_calls[0]["model"] == settings.GEMINI_MODEL
    assert "config" not in captured_calls[0]


def test_gemini_404_error_raises_ai_service_error_instead_of_fake_fallback(monkeypatch):
    class FailingModels:
        def generate_content(self, **kwargs):
            raise RuntimeError("404 NOT_FOUND. models/gemini-2.5-flash is no longer available to new users.")

    fake_client = SimpleNamespace(models=FailingModels())
    service = LLMService()
    monkeypatch.setattr(service, "_client", fake_client)

    with pytest.raises(AIServiceError) as exc_info:
        service.generate_json("Evaluate answer", operation="evaluate_answer")

    assert exc_info.value.status_code == 503
    assert "404" in exc_info.value.message
