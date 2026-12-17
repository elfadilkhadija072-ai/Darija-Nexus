from qdrant_client import QdrantClient

from src.config.settings import Settings, get_settings


def get_qdrant_client(settings: Settings | None = None) -> QdrantClient:
    """Create and return a QdrantClient configured from application settings."""
    cfg = settings or get_settings()
    return QdrantClient(url=cfg.QDRANT_URL)
