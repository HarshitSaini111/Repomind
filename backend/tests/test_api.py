from __future__ import annotations

from unittest.mock import patch, MagicMock
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.schemas.repository import (
    AnalyzeResponse,
    StatusResponse,
    RepositoryDetailResponse,
    FileInfo,
    FileContentResponse,
)


@pytest.fixture
def client():
    # Disable lifespan event DB startup during simple API tests if needed
    with TestClient(app) as test_client:
        yield test_client


class TestHealthEndpoint:
    def test_health_check(self, client):
        response = client.get("/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["version"] == "0.1.0"


class TestRepositoryEndpoints:
    def test_analyze_repository(self, client):
        with patch("app.services.repository_service.analyze") as mock_analyze:
            mock_analyze.return_value = AnalyzeResponse(
                repository_id="test-id-123",
                status="pending",
                message="Repository indexing started",
            )
            response = client.post(
                "/api/repositories/analyze",
                json={"github_url": "https://github.com/owner/repo"},
            )
            assert response.status_code == 202
            data = response.json()
            assert data["repository_id"] == "test-id-123"
            assert data["status"] == "pending"

    def test_get_status(self, client):
        with patch("app.services.repository_service.get_status") as mock_status:
            mock_status.return_value = StatusResponse(
                id="test-id-123",
                status="completed",
                owner="owner",
                name="repo",
                github_url="https://github.com/owner/repo",
                total_files=5,
                indexed_files=5,
                total_chunks=20,
                error_message=None,
                created_at="2026-01-01T00:00:00",
                updated_at="2026-01-01T00:00:00",
            )
            response = client.get("/api/repositories/test-id-123/status")
            assert response.status_code == 200
            data = response.json()
            assert data["status"] == "completed"
            assert data["total_files"] == 5

    def test_get_detail(self, client):
        with patch("app.services.repository_service.get_detail") as mock_detail:
            mock_detail.return_value = RepositoryDetailResponse(
                id="test-id-123",
                github_url="https://github.com/owner/repo",
                owner="owner",
                name="repo",
                description="A test repository",
                default_branch="main",
                commit_sha="abcdef123456",
                status="completed",
                total_files=5,
                indexed_files=5,
                total_chunks=20,
                error_message=None,
                created_at="2026-01-01T00:00:00",
                updated_at="2026-01-01T00:00:00",
            )
            response = client.get("/api/repositories/test-id-123")
            assert response.status_code == 200
            data = response.json()
            assert data["name"] == "repo"
            assert data["commit_sha"] == "abcdef123456"

    def test_list_files(self, client):
        with patch("app.services.repository_service.list_files") as mock_list:
            mock_list.return_value = [
                FileInfo(file_path="main.py", language="python", total_lines=50),
                FileInfo(file_path="utils.py", language="python", total_lines=30),
            ]
            response = client.get("/api/repositories/test-id-123/files")
            assert response.status_code == 200
            data = response.json()
            assert data["total"] == 2
            assert len(data["files"]) == 2

    def test_get_file_content(self, client):
        with patch("app.services.repository_service.get_file_content") as mock_content:
            mock_content.return_value = FileContentResponse(
                file_path="main.py",
                language="python",
                content="print('hello')\n",
                start_line=1,
                end_line=1,
                total_lines=1,
            )
            response = client.get(
                "/api/repositories/test-id-123/files/content",
                params={"path": "main.py", "start_line": 1, "end_line": 1},
            )
            assert response.status_code == 200
            data = response.json()
            assert data["file_path"] == "main.py"
            assert data["content"] == "print('hello')\n"
