from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application configuration loaded from environment variables and .env."""

    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    QDRANT_URL: str = "http://localhost:6333"
    COLLECTION_NAME: str = "support_tech"
    EMBEDDING_MODEL: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    CORS_ORIGINS: str = "http://localhost:5173"
    INGEST_BATCH_SIZE: int = 128

    SECRET_KEY: str = "change-me-to-a-long-random-secret-key"
    ENV: str = "development"
    COOKIE_SECURE: bool = False
    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'data' / 'app.db').as_posix()}"
    SCORE_THRESHOLD: float = 0.5  # to be calibrated with benchmarks/evaluate.py


def get_settings() -> Settings:
    """Return a cached or fresh Settings instance."""
    return Settings()
