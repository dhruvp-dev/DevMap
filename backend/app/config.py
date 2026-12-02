"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Runtime settings for the DevMap backend."""

    model_config = SettingsConfigDict(
        env_file=_BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: str = Field(default="", alias="GEMINI_API_KEY")
    gemini_model: str = Field(default="gemini-3.5-flash-lite", alias="GEMINI_MODEL")
    gemini_fallback_model: str = Field(
        default="gemini-3.5-flash-lite", alias="GEMINI_FALLBACK_MODEL"
    )
    max_upload_mb: int = Field(default=10, ge=1, le=50, alias="MAX_UPLOAD_MB")
    max_image_dim: int = Field(default=2048, ge=512, le=4096)
    min_image_dim: int = Field(default=800, ge=256, le=2048)
    low_confidence_threshold: float = Field(
        default=0.70, ge=0.0, le=1.0, alias="LOW_CONFIDENCE_THRESHOLD"
    )
    allowed_origins: str = Field(
        default="http://localhost:3000,http://127.0.0.1:3000",
        alias="ALLOWED_ORIGINS",
    )

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
