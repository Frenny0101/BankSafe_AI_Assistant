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

    llm_provider: str = Field(default="gemini", alias="LLM_PROVIDER")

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
