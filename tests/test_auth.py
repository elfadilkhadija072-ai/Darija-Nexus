import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.api.main import create_app
from src.auth.router import _LOGIN_ATTEMPTS
from src.db.database import Base, get_db


@pytest.fixture()
def client():
    _LOGIN_ATTEMPTS.clear()
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    Base.metadata.create_all(bind=engine)

    app = create_app()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    Base.metadata.drop_all(bind=engine)


def test_register_success(client: TestClient):
    res = client.post(
        "/api/auth/register",
        json={"name": "Israaa", "email": "israaa@example.com", "password": "password123"},
    )
    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "israaa@example.com"
    assert data["name"] == "Israaa"
    assert "access_token" in res.cookies


def test_register_duplicate_email(client: TestClient):
    payload = {"name": "Israaa", "email": "dup@example.com", "password": "password123"}
    res1 = client.post("/api/auth/register", json=payload)
    assert res1.status_code == 201

    res2 = client.post("/api/auth/register", json=payload)
    assert res2.status_code == 409


def test_login_success(client: TestClient):
    client.post(
        "/api/auth/register",
        json={"name": "Israaa", "email": "login@example.com", "password": "password123"},
    )
    client.cookies.clear()

    res = client.post(
        "/api/auth/login",
        json={"email": "login@example.com", "password": "password123"},
    )
    assert res.status_code == 200
    assert res.json()["email"] == "login@example.com"
    assert "access_token" in res.cookies


def test_login_wrong_password(client: TestClient):
    client.post(
        "/api/auth/register",
        json={"name": "Israaa", "email": "wrong@example.com", "password": "password123"},
    )
    client.cookies.clear()

    res = client.post(
        "/api/auth/login",
        json={"email": "wrong@example.com", "password": "wrongpassword"},
    )
    assert res.status_code == 401
    assert res.json()["error"]["message"] == "Invalid email or password."


def test_me_without_cookie_returns_401(client: TestClient):
    res = client.get("/api/auth/me")
    assert res.status_code == 401


def test_logout_clears_cookie(client: TestClient):
    client.post(
        "/api/auth/register",
        json={"name": "Israaa", "email": "logout@example.com", "password": "password123"},
    )
    assert client.get("/api/auth/me").status_code == 200

    res = client.post("/api/auth/logout")
    assert res.status_code == 200
    set_cookie = res.headers.get("set-cookie", "")
    assert "access_token=" in set_cookie
    assert client.get("/api/auth/me").status_code == 401


def test_patch_me_updates_preferences(client: TestClient):
    client.post(
        "/api/auth/register",
        json={"name": "Israaa", "email": "prefs@example.com", "password": "password123"},
    )
    res = client.patch("/api/me", json={"language": "ar", "theme": "dark"})
    assert res.status_code == 200
    data = res.json()
    assert data["language"] == "ar"
    assert data["theme"] == "dark"
