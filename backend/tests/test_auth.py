from __future__ import annotations

import time
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db
from app.models.user import User
from app.services.auth_service import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
)

# In-memory SQLite with StaticPool so all connections share the same memory DB
test_engine = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(scope="function")
def test_db():
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture(scope="function")
def client(test_db):
    def override_get_db():
        try:
            yield test_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


class TestPasswordHashing:
    def test_hash_and_verify(self):
        plain = "MySecretPassw0rd!"
        hashed = hash_password(plain)
        assert hashed != plain
        assert hashed.startswith("$2b$")
        assert verify_password(plain, hashed) is True
        assert verify_password("WrongPassw0rd", hashed) is False

    def test_salt_uniqueness(self):
        p1 = hash_password("SamePassword123")
        p2 = hash_password("SamePassword123")
        assert p1 != p2  # Different bcrypt salts


class TestJWTTokens:
    def test_create_and_decode_token(self):
        token = create_access_token(user_id="user_abc", email="test@repo.ai", name="Test User")
        payload = decode_access_token(token)
        assert payload["sub"] == "user_abc"
        assert payload["email"] == "test@repo.ai"
        assert payload["name"] == "Test User"
        assert payload["exp"] > time.time()

    def test_expired_token(self):
        token = create_access_token(user_id="user_abc", email="test@repo.ai", expires_in=-10)
        with pytest.raises(ValueError, match="Token has expired"):
            decode_access_token(token)

    def test_tampered_token(self):
        token = create_access_token(user_id="user_abc", email="test@repo.ai")
        parts = token.split(".")
        tampered_token = f"{parts[0]}.{parts[1]}.tamperedSignatureHere"
        with pytest.raises(ValueError):
            decode_access_token(tampered_token)


class TestAuthEndpoints:
    def test_signup_success(self, client):
        payload = {
            "email": "Developer@RepoMind.ai",
            "password": "Password123!",
            "name": "Lead Developer",
        }
        res = client.post("/api/auth/signup", json=payload)
        assert res.status_code == 201
        data = res.json()
        assert "access_token" in data
        assert data["token_type"] == "bearer"
        assert data["user"]["email"] == "developer@repomind.ai"  # Lowercased
        assert data["user"]["name"] == "Lead Developer"

    def test_signup_duplicate_email(self, client):
        payload = {"email": "dup@repo.ai", "password": "Password123!", "name": "User 1"}
        res1 = client.post("/api/auth/signup", json=payload)
        assert res1.status_code == 201

        # Second attempt with same email
        res2 = client.post("/api/auth/signup", json=payload)
        assert res2.status_code == 400
        assert res2.json()["detail"]["code"] == "EMAIL_ALREADY_EXISTS"

    def test_signup_short_password(self, client):
        payload = {"email": "short@repo.ai", "password": "123"}
        res = client.post("/api/auth/signup", json=payload)
        assert res.status_code == 422  # Validation error (min_length=6)

    def test_login_success(self, client):
        # Register user first
        client.post(
            "/api/auth/signup",
            json={"email": "alice@repo.ai", "password": "AliceSecretPassword123"},
        )

        # Login
        login_res = client.post(
            "/api/auth/login",
            json={"email": "alice@repo.ai", "password": "AliceSecretPassword123"},
        )
        assert login_res.status_code == 200
        data = login_res.json()
        assert "access_token" in data
        assert data["user"]["email"] == "alice@repo.ai"

    def test_login_wrong_password(self, client):
        client.post(
            "/api/auth/signup",
            json={"email": "bob@repo.ai", "password": "BobPassword123"},
        )

        res = client.post(
            "/api/auth/login",
            json={"email": "bob@repo.ai", "password": "WrongPassword"},
        )
        assert res.status_code == 401
        assert res.json()["detail"]["code"] == "INVALID_CREDENTIALS"

    def test_login_nonexistent_email(self, client):
        res = client.post(
            "/api/auth/login",
            json={"email": "nonexistent@repo.ai", "password": "AnyPassword123"},
        )
        assert res.status_code == 401
        assert res.json()["detail"]["code"] == "INVALID_CREDENTIALS"

    def test_get_current_user_me(self, client):
        # Signup
        signup_res = client.post(
            "/api/auth/signup",
            json={"email": "carol@repo.ai", "password": "CarolPassword123", "name": "Carol"},
        )
        token = signup_res.json()["access_token"]

        # Call /me with Bearer token
        me_res = client.get(
            "/api/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me_res.status_code == 200
        user_data = me_res.json()
        assert user_data["email"] == "carol@repo.ai"
        assert user_data["name"] == "Carol"

    def test_get_me_missing_token(self, client):
        res = client.get("/api/auth/me")
        assert res.status_code == 401
        assert res.json()["detail"]["code"] == "UNAUTHORIZED"

    def test_get_me_invalid_token(self, client):
        res = client.get(
            "/api/auth/me",
            headers={"Authorization": "Bearer fake.garbage.token"},
        )
        assert res.status_code == 401
        assert res.json()["detail"]["code"] == "INVALID_TOKEN"
