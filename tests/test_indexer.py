from qdrant_client import QdrantClient, models

from src.ingestion.indexer import IndexDocument, make_point_id, upsert_documents


class _FakeEmbedder:
    """Lightweight deterministic embedder for unit tests."""

    def embed(self, texts: list[str]) -> list[list[float]]:
        vectors: list[list[float]] = []
        for idx, text in enumerate(texts):
            base = float((len(text) + idx) % 10 + 1)
            vectors.append([base, 1.0, 0.5, 0.25])
        return vectors


def test_indexer_is_idempotent() -> None:
    client = QdrantClient(":memory:")
    collection_name = "test_support_tech"
    client.create_collection(
        collection_name=collection_name,
        vectors_config=models.VectorParams(size=4, distance=models.Distance.COSINE),
    )

    docs = [
        IndexDocument(
            text="lwifi kayt9ta3 bzf",
            solution="Redemarrez le routeur",
            category="network",
            problem_id="prob_wifi_01",
            type="query",
            script="latin",
        ),
        IndexDocument(
            text="le wi-fi se deconnecte regulierement",
            solution="Redemarrez le routeur",
            category="network",
            problem_id="prob_wifi_01",
            type="knowledge",
            script="latin",
        ),
    ]
    embedder = _FakeEmbedder()

    first_upserted = upsert_documents(client, collection_name, docs, embedder, batch_size=1)
    first_count = client.count(collection_name=collection_name, exact=True).count

    second_upserted = upsert_documents(client, collection_name, docs, embedder, batch_size=1)
    second_count = client.count(collection_name=collection_name, exact=True).count

    assert first_upserted == 2
    assert second_upserted == 2
    assert first_count == 2
    assert second_count == 2


def test_make_point_id_is_deterministic() -> None:
    id1 = make_point_id("prob_1", "query", "salam")
    id2 = make_point_id("prob_1", "query", "salam")
    id3 = make_point_id("prob_1", "knowledge", "salam")
    assert id1 == id2
    assert id1 != id3
