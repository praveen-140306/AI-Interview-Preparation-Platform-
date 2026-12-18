import logging
import sys
from typing import Optional


def setup_logging() -> logging.Logger:
    logger = logging.getLogger("ai_interview_platform")
    logger.setLevel(logging.INFO)

    formatter = logging.Formatter(
        "[%(asctime)s] [%(levelname)s] [%(name)s:%(lineno)d] - %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setFormatter(formatter)

    if not logger.handlers:
        logger.addHandler(console_handler)

    return logger


logger = setup_logging()


def log_ai_telemetry(
    operation: str,
    model: str,
    latency_ms: float,
    status: str,
    prompt_tokens: Optional[int] = None,
    output_tokens: Optional[int] = None,
    error: Optional[str] = None,
) -> None:
    logger.info(
        f"AI_TELEMETRY op={operation} model={model} status={status} "
        f"latency_ms={latency_ms:.1f} prompt_tokens={prompt_tokens} "
        f"output_tokens={output_tokens} error={error or 'none'}"
    )
