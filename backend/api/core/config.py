import os
import secrets
from typing import List, Union
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_EPHEMERAL_DEV_SECRET = secrets.token_urlsafe(48)


class Settings(BaseSettings):
    PROJECT_NAME: str = "InterviewPrep AI"
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"

    ENV: str = "development"
    DEBUG: bool = False
    PORT: int = 8000

    ALLOWED_ORIGINS: Union[List[str], str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ]

    DATABASE_URL: str = "sqlite:///./ai_interview_prep.db"

    JWT_SECRET: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    ADMIN_EMAILS: Union[List[str], str] = []

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-001"
    GEMINI_TIMEOUT_SECONDS: int = 30
    GEMINI_MAX_RETRIES: int = 2

    CHROMA_PERSIST_DIR: str = "./chroma_db_store"
    CHROMA_COLLECTION_NAME: str = "interviewprep_rag_chunks"
    CHUNK_SIZE: int = 400
    CHUNK_OVERLAP: int = 80
    TOP_K_RETRIEVAL: int = 5

    MAX_UPLOAD_SIZE_MB: int = 10

    @field_validator("ALLOWED_ORIGINS", mode="before")
    @classmethod
    def parse_origins(cls, v):
        if isinstance(v, str):
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    @field_validator("ADMIN_EMAILS", mode="before")
    @classmethod
    def parse_admins(cls, v):
        if isinstance(v, str):
            return [email.strip().lower() for email in v.split(",") if email.strip()]
        return [email.strip().lower() for email in v]

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @property
    def effective_jwt_secret(self) -> str:
        secret = (self.JWT_SECRET or "").strip()
        if secret and secret != "replace-with-a-long-random-secret-key":
            return secret
        if self.ENV.lower() == "production":
            raise RuntimeError(
                "JWT_SECRET environment variable must be configured with a strong secret in production."
            )
        return _EPHEMERAL_DEV_SECRET

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
