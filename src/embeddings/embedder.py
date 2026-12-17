import logging
from typing import Protocol

from sentence_transformers import SentenceTransformer

from src.config.settings import get_settings

logger = logging.getLogger(__name__)


class EmbedderProtocol(Protocol):
    """Protocol for any embedder returning normalized float vectors."""

    @property
    def vector_size(self) -> int: ...

    def embed(self, texts: list[str]) -> list[list[float]]: ...

_MODEL_CACHE: dict[str, SentenceTransformer] = {}
_EMBEDDER_CACHE: dict[str, "Embedder"] = {}


def _load_model(model_name: str) -> SentenceTransformer:
    """Load and cache a SentenceTransformer model once per model_name."""
    if model_name not in _MODEL_CACHE:
        logger.info("Loading embedding model: %s", model_name)
        _MODEL_CACHE[model_name] = SentenceTransformer(model_name)
    return _MODEL_CACHE[model_name]


class Embedder:
    """Wrapper around SentenceTransformer with normalized batch embeddings."""

    def __init__(self, model_name: str | None = None, batch_size: int = 64) -> None:
        self.model_name = model_name or get_settings().EMBEDDING_MODEL
        self.batch_size = batch_size
        self._model = _load_model(self.model_name)

    @property
    def vector_size(self) -> int:
        """Return the embedding dimension reported by the loaded model."""
        dim = self._model.get_sentence_embedding_dimension()
        if dim is None:
            raise ValueError(f"Model {self.model_name} did not report an embedding dimension.")
        return int(dim)

    def embed(self, texts: list[str]) -> list[list[float]]:
        """Encode a list of strings into L2-normalized float vectors."""
        if not texts:
            return []
        vectors = self._model.encode(
            texts,
            batch_size=self.batch_size,
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        )
        return vectors.tolist()


def get_embedder(model_name: str | None = None) -> Embedder:
    """Return a module-level cached Embedder instance."""
    resolved = model_name or get_settings().EMBEDDING_MODEL
    if resolved not in _EMBEDDER_CACHE:
        _EMBEDDER_CACHE[resolved] = Embedder(model_name=resolved)
    return _EMBEDDER_CACHE[resolved]
