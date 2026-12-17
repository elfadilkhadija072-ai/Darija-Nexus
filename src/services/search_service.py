import logging
import time
from typing import Any

from pydantic import BaseModel
from qdrant_client import QdrantClient

from src.config.settings import Settings, get_settings
from src.embeddings.embedder import EmbedderProtocol
from src.preprocessing.cleaner import clean_text
from src.search.searcher import SearchResultItem, VectorSearcher

logger = logging.getLogger(__name__)


class SearchServiceResponse(BaseModel):
    """Full search response including latency breakdown and vector preview."""

    query_clean: str
    embedding_ms: float
    qdrant_ms: float
    total_ms: float
    embedding_preview: list[float]
    vector_size: int
    filter_used: dict[str, str]
    results: list[SearchResultItem]


class SearchService:
    """Orchestrates query cleaning, embedding, Qdrant search, and stats."""

    def __init__(
        self,
        client: QdrantClient,
        embedder: EmbedderProtocol,
        collection_name: str,
        model_name: str,
    ) -> None:
        self.client = client
        self.embedder = embedder
        self.collection_name = collection_name
        self.model_name = model_name
        self.searcher = VectorSearcher(
            client=client,
            embedder=embedder,
            collection_name=collection_name,
        )

    def search(
        self,
        query: str,
        limit: int = 5,
        category: str | None = None,
        script: str | None = None,
    ) -> SearchServiceResponse:
        """Clean, embed, and search Qdrant while measuring stage latencies."""
        t_start = time.perf_counter()
        query_clean = clean_text(query)

        t_embed_start = time.perf_counter()
        query_vector = self.embedder.embed([query_clean])[0]
        embedding_ms = round((time.perf_counter() - t_embed_start) * 1000.0, 2)

        t_qdrant_start = time.perf_counter()
        results = self.searcher.search_vector(
            query_vector=query_vector,
            limit=limit,
            category=category,
            script=script,
        )
        qdrant_ms = round((time.perf_counter() - t_qdrant_start) * 1000.0, 2)
        total_ms = round((time.perf_counter() - t_start) * 1000.0, 2)

        filter_used: dict[str, str] = {}
        if category:
            filter_used["category"] = category
        if script:
            filter_used["script"] = script

        logger.info(
            "Search completed: query='%s' results=%d embed=%.2fms qdrant=%.2fms",
            query_clean,
            len(results),
            embedding_ms,
            qdrant_ms,
        )
        return SearchServiceResponse(
            query_clean=query_clean,
            embedding_ms=embedding_ms,
            qdrant_ms=qdrant_ms,
            total_ms=total_ms,
            embedding_preview=[round(float(v), 6) for v in query_vector[:8]],
            vector_size=len(query_vector),
            filter_used=filter_used,
            results=results,
        )

    def get_categories(self) -> list[str]:
        """Return sorted unique categories present in the collection."""
        categories: set[str] = set()
        offset: Any = None
        while True:
            records, offset = self.client.scroll(
                collection_name=self.collection_name,
                limit=256,
                offset=offset,
                with_payload=["category"],
                with_vectors=False,
            )
            for rec in records:
                cat = (rec.payload or {}).get("category")
                if cat:
                    categories.add(str(cat))
            if offset is None:
                break
        return sorted(categories)

    def get_stats(self) -> dict[str, Any]:
        """Return collection size, model name, and vector dimension."""
        points_count = self.client.count(
            collection_name=self.collection_name,
            exact=True,
        ).count
        return {
            "points_count": points_count,
            "collection": self.collection_name,
            "model": self.model_name,
            "vector_size": self.embedder.vector_size,
        }


def build_default_search_service(settings: Settings | None = None) -> SearchService:
    """Create a SearchService wired to configured Qdrant and Embedder."""
    from src.clients.qdrant import get_qdrant_client
    from src.embeddings.embedder import get_embedder

    cfg = settings or get_settings()
    return SearchService(
        client=get_qdrant_client(cfg),
        embedder=get_embedder(cfg.EMBEDDING_MODEL),
        collection_name=cfg.COLLECTION_NAME,
        model_name=cfg.EMBEDDING_MODEL,
    )
