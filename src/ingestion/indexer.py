import logging
import uuid
from typing import Callable, Literal

from pydantic import BaseModel
from qdrant_client import QdrantClient, models

from src.config.settings import get_settings
from src.embeddings.embedder import EmbedderProtocol

logger = logging.getLogger(__name__)


class IndexDocument(BaseModel):
    """Document payload indexed into Qdrant."""

    text: str
    solution: str
    category: str
    problem_id: str
    type: Literal["knowledge", "query"]
    script: str


def make_point_id(problem_id: str, item_type: str, text: str) -> str:
    """Return a deterministic UUID5 string so re-ingestion never duplicates points."""
    key = f"{problem_id}|{item_type}|{text}"
    return str(uuid.uuid5(uuid.NAMESPACE_DNS, key))


def upsert_documents(
    client: QdrantClient,
    collection_name: str,
    documents: list[IndexDocument],
    embedder: EmbedderProtocol,
    batch_size: int | None = None,
    on_batch: Callable[[int], None] | None = None,
) -> int:
    """Embed and upsert documents in batches into Qdrant."""
    if not documents:
        return 0

    resolved_batch_size = batch_size or get_settings().INGEST_BATCH_SIZE
    total_upserted = 0

    for start in range(0, len(documents), resolved_batch_size):
        batch = documents[start : start + resolved_batch_size]
        vectors = embedder.embed([doc.text for doc in batch])
        points = [
            models.PointStruct(
                id=make_point_id(doc.problem_id, doc.type, doc.text),
                vector=vector,
                payload=doc.model_dump(),
            )
            for doc, vector in zip(batch, vectors)
        ]
        client.upsert(collection_name=collection_name, points=points, wait=True)
        total_upserted += len(points)
        if on_batch is not None:
            on_batch(len(points))

    logger.info(
        "Upserted %d points into collection '%s' (batch_size=%d).",
        total_upserted,
        collection_name,
        resolved_batch_size,
    )
    return total_upserted
