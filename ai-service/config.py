"""
BankSafe AI — AI Service Configuration (pydantic-settings)

Validates all required environment variables at startup so the service
fails closed if its internal signing secret is missing or too weak.
"""

from functools import lru_cache
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    environment: str = Field(default="development", alias="ENVIRONMENT")
    host: str = Field(default="127.0.0.1", alias="HOST")
    port: int = Field(default=8000, alias="PORT")

    # Separate secret from customer JWT_SECRET in Express.
    service_jwt_secret: str = Field(alias="AI_SERVICE_JWT_SECRET")
    service_jwt_issuer: str = Field(
        default="banksafe-ai-backend", alias="AI_SERVICE_JWT_ISSUER"
    )
    service_jwt_audience: str = Field(
        default="banksafe-ai-service", alias="AI_SERVICE_JWT_AUDIENCE"
    )
    max_token_age_seconds: int = Field(
        default=120, ge=10, le=300, alias="AI_SERVICE_MAX_TOKEN_AGE_SECONDS"
    )

    max_request_size_bytes: int = Field(
        default=102400, ge=1024, le=5_242_880, alias="MAX_REQUEST_SIZE_BYTES"
    )
    max_document_size_bytes: int = Field(
        default=5_242_880, ge=1024, le=20_971_520, alias="MAX_DOCUMENT_SIZE_BYTES"
    )

    # Configurable LLM / Embedding provider (gemini or groq)
    llm_provider: str = Field(default="gemini", alias="LLM_PROVIDER")
    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    gemini_chat_model: str = Field(
        default="gemini-2.0-flash", alias="GEMINI_CHAT_MODEL"
    )
    gemini_embedding_model: str = Field(
        default="models/text-embedding-004", alias="GEMINI_EMBEDDING_MODEL"
    )
    groq_api_key: str = Field(default="", alias="GROQ_API_KEY")
    groq_chat_model: str = Field(
        default="llama-3.3-70b-versatile", alias="GROQ_CHAT_MODEL"
    )

    # Qdrant Cloud configuration (no Docker required)
    qdrant_url: str = Field(default="", alias="QDRANT_URL")
    qdrant_api_key: str = Field(default="", alias="QDRANT_API_KEY")
    qdrant_collection: str = Field(
        default="banksafe_policies", alias="QDRANT_COLLECTION"
    )

    # Retrieval tuning
    rag_top_k: int = Field(default=10, ge=1, le=10, alias="RAG_TOP_K")
    rag_min_score: float = Field(default=0.05, ge=0.0, le=1.0, alias="RAG_MIN_SCORE")

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("service_jwt_secret")
    @classmethod
    def validate_secret_length(cls, value: str) -> str:
        if len(value.strip()) < 32:
            raise ValueError(
                "AI_SERVICE_JWT_SECRET must be at least 32 characters long."
            )
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
