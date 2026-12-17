from fastapi.testclient import TestClient
from qdrant_client import QdrantClient, models

from src.api.main import app, get_search_service
from src.ingestion.indexer import IndexDocument, upsert_documents
from src.services.search_service import SearchService


class _FakeEmbedder:
    """Deterministic 4D embedder for API tests without model downloads."""

    @property
    def vector_size(self) -> int:
        return 4

    def embed(self, texts: list[str]) -> list[list[float]]:
        vectors: list[list[float]] = []
        for text in texts:
            lower = text.lower()
            if "wifi" in lower or "connexion" in lower:
                vectors.append([0.9, 0.1, 0.0, 0.0])
            elif "batterie" in lower:
                vectors.append([0.0, 0.9, 0.1, 0.0])
            else:
                vectors.append([0.1, 0.1, 0.9, 0.0])
        return vectors


def _build_test_service() -> SearchService:
    client = QdrantClient(":memory:")
    collection_name = "test_api_collection"
    client.create_collection(
        collection_name=collection_name,
        vectors_config=models.VectorParams(size=4, distance=models.Distance.COSINE),
    )
    embedder = _FakeEmbedder()
    docs = [
        IndexDocument(
            text="lwifi kayt9ta3 bzf",
            solution="Redemarrez le routeur.",
            category="network",
            problem_id="prob_wifi_01",
            type="query",
            script="latin",
        ),
        IndexDocument(
            text="lbatterie katkhwa daghya",
            solution="Reduisez la luminosite.",
            category="battery",
            problem_id="prob_battery_09",
            type="query",
            script="latin",
        ),
    ]
    upsert_documents(client, collection_name, docs, embedder, batch_size=10)
    return SearchService(
        client=client,
        embedder=embedder,
        collection_name=collection_name,
        model_name="fake-test-model",
    )


def _get_client() -> TestClient:
    test_service = _build_test_service()
    app.dependency_overrides[get_search_service] = lambda: test_service
    return TestClient(app)


def test_health_endpoint() -> None:
    client = _get_client()
    try:
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json() == {"status": "ok"}
    finally:
        app.dependency_overrides.clear()


def test_categories_and_stats_endpoints() -> None:
    client = _get_client()
    try:
        cat_res = client.get("/api/categories")
        assert cat_res.status_code == 200
        assert cat_res.json() == {"categories": ["battery", "network"]}

        stats_res = client.get("/api/stats")
        assert stats_res.status_code == 200
        assert stats_res.json() == {
            "points_count": 2,
            "collection": "test_api_collection",
            "model": "fake-test-model",
            "vector_size": 4,
        }
    finally:
        app.dependency_overrides.clear()


def test_search_endpoint_and_filters() -> None:
    client = _get_client()
    try:
        res = client.post("/api/search", json={"query": "wifi tay9ta3", "limit": 2, "category": "network"})
        assert res.status_code == 200
        body = res.json()
        assert body["query_clean"] == "wifi tay9ta3"
        assert body["vector_size"] == 4
        assert len(body["embedding_preview"]) == 4
        assert body["filter_used"] == {"category": "network"}
        assert len(body["results"]) == 1
        assert body["results"][0]["problem_id"] == "prob_wifi_01"
    finally:
        app.dependency_overrides.clear()


def test_search_validation_errors() -> None:
    client = _get_client()
    try:
        empty_res = client.post("/api/search", json={"query": "   "})
        assert empty_res.status_code == 422
        assert empty_res.json()["error"]["code"] == 422

        limit_res = client.post("/api/search", json={"query": "wifi", "limit": 25})
        assert limit_res.status_code == 422
        assert limit_res.json()["error"]["code"] == 422

        long_res = client.post("/api/search", json={"query": "a" * 501})
        assert long_res.status_code == 422
        assert long_res.json()["error"]["code"] == 422
    finally:
        app.dependency_overrides.clear()


def test_benchmarks_endpoint() -> None:
    client = _get_client()
    try:
        res = client.get("/api/benchmarks")
        assert res.status_code == 200
        assert isinstance(res.json(), list)
    finally:
        app.dependency_overrides.clear()
