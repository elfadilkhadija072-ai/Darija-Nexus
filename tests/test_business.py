import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.api.main import create_app
from src.auth.router import _LOGIN_ATTEMPTS
from src.db.database import Base, get_db
from src.db.models import Search


@pytest.fixture()
def db_session_factory():
    _LOGIN_ATTEMPTS.clear()
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    Base.metadata.create_all(bind=engine)
    yield TestingSessionLocal
    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session_factory):
    app = create_app()

    def override_get_db():
        db = db_session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client


def _register(client: TestClient, email: str, name: str = "User") -> int:
    res = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": "password123"},
    )
    assert res.status_code == 201
    return res.json()["id"]


def test_favorites_toggling(client: TestClient):
    _register(client, "fav@example.com")

    res_add = client.post("/api/favorites", json={"problem_id": "prob-1"})
    assert res_add.status_code == 201
    assert res_add.json()["is_favorite"] is True

    res_list = client.get("/api/favorites")
    assert res_list.status_code == 200
    assert [f["problem_id"] for f in res_list.json()["favorites"]] == ["prob-1"]

    res_del = client.delete("/api/favorites/prob-1")
    assert res_del.status_code == 200
    assert res_del.json()["is_favorite"] is False

    res_list2 = client.get("/api/favorites")
    assert res_list2.json()["favorites"] == []


def test_ownership_history_and_feedback(client: TestClient, db_session_factory):
    user1_id = _register(client, "u1@example.com", "User1")

    # Seed a search owned by user1
    db = db_session_factory()
    s = Search(
        user_id=user1_id,
        query="wifi tay9ta3",
        query_clean="wifi tay9ta3",
        top_problem_id="prob-1",
        top_score=0.85,
        latency_ms=42.0,
    )
    db.add(s)
    db.commit()
    db.refresh(s)
    search_id = s.id
    db.close()

    # User1 can submit feedback
    fb_ok = client.post(
        "/api/feedback",
        json={"search_id": search_id, "problem_id": "prob-1", "useful": True},
    )
    assert fb_ok.status_code == 201

    # Switch to User2
    client.cookies.clear()
    _register(client, "u2@example.com", "User2")

    # User2 cannot submit feedback on User1's search
    fb_forbidden = client.post(
        "/api/feedback",
        json={"search_id": search_id, "problem_id": "prob-1", "useful": False},
    )
    assert fb_forbidden.status_code == 403

    # User2 cannot delete User1's history
    del_not_found = client.delete(f"/api/history/{search_id}")
    assert del_not_found.status_code == 404


def test_dashboard_shape(client: TestClient):
    _register(client, "dash@example.com")
    res = client.get("/api/dashboard")
    assert res.status_code == 200
    data = res.json()
    for scope in ("user", "global"):
        assert scope in data
        assert "searches_per_day" in data[scope]
        assert "top_categories" in data[scope]
        assert "avg_latency_ms" in data[scope]
        assert "useful_feedback_share" in data[scope]
        assert "low_confidence_share" in data[scope]


def test_public_examples_fallback(client: TestClient):
    res = client.get("/api/examples")
    assert res.status_code == 200
    assert len(res.json()["examples"]) == 6
