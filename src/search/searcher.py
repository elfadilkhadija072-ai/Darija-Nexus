import logging
from typing import Any

from pydantic import BaseModel
from qdrant_client import QdrantClient, models

from src.embeddings.embedder import EmbedderProtocol

logger = logging.getLogger(__name__)


class SearchResultItem(BaseModel):
    """Typed search hit returned from Qdrant."""

    id: str
    score: float
    problem: str
    solution: str
    category: str
    script: str
    problem_id: str


def build_filter(
    category: str | None = None,
    script: str | None = None,
) -> models.Filter | None:
    """Build an optional Qdrant Filter on category and/or script."""
    conditions: list[models.FieldCondition] = []
    if category:
        conditions.append(
            models.FieldCondition(key="category", match=models.MatchValue(value=category))
        )
    if script:
        conditions.append(
            models.FieldCondition(key="script", match=models.MatchValue(value=script))
        )
    if not conditions:
        return None
    return models.Filter(must=conditions)


class VectorSearcher:
    """Executes semantic vector queries against a Qdrant collection."""

    def __init__(
        self,
        client: QdrantClient,
        embedder: EmbedderProtocol,
        collection_name: str,
    ) -> None:
        self.client = client
        self.embedder = embedder
        self.collection_name = collection_name

    def search_vector(
        self,
        query_vector: list[float],
        limit: int = 5,
        category: str | None = None,
        script: str | None = None,
    ) -> list[SearchResultItem]:
        """Query Qdrant with a pre-computed embedding vector and optional filters."""
        query_filter = build_filter(category=category, script=script)
        response = self.client.query_points(
            collection_name=self.collection_name,
            query=query_vector,
            query_filter=query_filter,
            limit=limit,
            with_payload=True,
        )

        results: list[SearchResultItem] = []
        for point in response.points:
            payload: dict[str, Any] = point.payload or {}
            results.append(
                SearchResultItem(
                    id=str(point.id),
                    score=float(point.score),
                    problem=str(payload.get("text", "")),
                    solution=str(payload.get("solution", "")),
                    category=str(payload.get("category", "")),
                    script=str(payload.get("script", "")),
                    problem_id=str(payload.get("problem_id", "")),
                )
            )
        logger.debug(
            "Qdrant query returned %d points (collection=%s, limit=%d).",
            len(results),
            self.collection_name,
            limit,
        )
        return results

    def search(
        self,
        cleaned_query: str,
        limit: int = 5,
        category: str | None = None,
        script: str | None = None,
    ) -> list[SearchResultItem]:
        """Embed a cleaned query string and search Qdrant."""
        vectors = self.embedder.embed([cleaned_query])
        return self.search_vector(
            query_vector=vectors[0],
            limit=limit,
            category=category,
            script=script,
        )
