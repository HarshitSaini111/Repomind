"""End-to-end ingestion test: a real tar.gz served through a mock GitHub transport goes
through all pipeline stages into SQLite + FTS5 + Chroma, then hybrid retrieval and chat
(with a stubbed Gemini) return verified, line-accurate citations. No network is used."""
from __future__ import annotations

import io
import json
import tarfile
import uuid
from unittest.mock import patch

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.database import SessionLocal, create_tables
from app.main import app
from app.models.code_chunk import CodeChunk
from app.models.repository import Repository
from app.services import embedding_service, github_service, retrieval_service, vector_service
from app.workers import indexing_worker

AUTH_PY = (
    "\n\n"  # leading blank lines must not shift line numbers
    "import hashlib\n"
    "\n"
    "def check_password(user, password):\n"
    "    digest = hashlib.sha256(password.encode()).hexdigest()\n"
    "    return digest == user.password_hash\n"
)
FILES = {
    "README.md": "# Demo\nA tiny demo service.\n",
    "app/auth.py": AUTH_PY,
    "app/routes.py": "from fastapi import APIRouter\nrouter = APIRouter()\n\n@router.get('/health')\ndef health():\n    return {'ok': True}\n",
    "requirements.txt": "fastapi==0.110.0\n",
    ".env": "SECRET=hunter2\n",                       # must be filtered out
    "config.py": "KEY = 'AKIAABCDEFGHIJKLMNOP'\n",      # must be redacted
    "node_modules/x/index.js": "module.exports = 1\n",  # must be skipped
}


def _tarball() -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tf:
        for path, text in FILES.items():
            data = text.encode()
            info = tarfile.TarInfo(f"demo-main/{path}")
            info.size = len(data)
            tf.addfile(info, io.BytesIO(data))
    return buf.getvalue()


def _fake_vectors(texts, task_type="RETRIEVAL_DOCUMENT"):
    # Deterministic 768-d vectors: "password" texts point one way, others another.
    out = []
    for t in texts:
        v = [0.0] * 768
        v[0 if "password" in t.lower() else 1] = 1.0
        out.append(v)
    return out


@pytest.fixture
def indexed_repo():
    create_tables()
    vector_service.init_vector_service()
    tar = _tarball()

    def handler(request):
        assert request.url.host in ("github.com", "codeload.github.com")
        return httpx.Response(200, content=tar)

    real_client = httpx.Client

    def client_factory(*a, **kw):
        kw["transport"] = httpx.MockTransport(handler)
        return real_client(*a, **kw)

    db = SessionLocal()
    repo = Repository(id=str(uuid.uuid4()), github_url="https://github.com/demo/demo", owner="demo",
                      name="demo", default_branch="main", status="pending")
    db.add(repo)
    db.commit()
    with patch.object(github_service.httpx, "Client", side_effect=client_factory), \
         patch.object(embedding_service, "embed_batch", side_effect=_fake_vectors):
        indexing_worker.run_pipeline(repo.id)  # run synchronously
    db.refresh(repo)
    yield db, repo
    vector_service.delete_repository(repo.id)
    db.close()


def test_pipeline_indexes_real_archive(indexed_repo):
    db, repo = indexed_repo
    assert repo.status == "completed", repo.error_message
    paths = {c.file_path for c in db.query(CodeChunk).filter(CodeChunk.repository_id == repo.id)}
    assert {"README.md", "app/auth.py", "app/routes.py", "requirements.txt", "config.py"} <= paths
    assert ".env" not in paths and not any(p.startswith("node_modules") for p in paths)
    config = db.query(CodeChunk).filter(CodeChunk.repository_id == repo.id, CodeChunk.file_path == "config.py").one()
    assert "AKIA" not in config.content and "[REDACTED_SECRET]" in config.content
    assert repo.embedded_chunks == repo.total_chunks > 0


def test_hybrid_retrieval_finds_code_by_keyword_and_vector(indexed_repo):
    db, repo = indexed_repo
    vec = _fake_vectors(["password"])[0]
    hits = retrieval_service.retrieve(db, repo.id, "check_password", vec)
    assert hits[0].file_path == "app/auth.py"
    # keyword-only path (query could not be embedded) still works
    hits_kw = retrieval_service.retrieve(db, repo.id, "check_password", None)
    assert hits_kw and hits_kw[0].file_path == "app/auth.py"


def test_chat_returns_line_accurate_verified_citations(indexed_repo):
    db, repo = indexed_repo
    chunk = db.query(CodeChunk).filter(CodeChunk.repository_id == repo.id,
                                       CodeChunk.file_path == "app/auth.py").one()
    # In the original file, check_password is defined on line 5.
    assert AUTH_PY.splitlines()[4].startswith("def check_password")
    model_reply = json.dumps({
        "answer": "Passwords are SHA-256 hashed in `check_password`.",
        "citations": [{"id": chunk.id, "start_line": 5, "end_line": 7},
                      {"id": "made-up-id", "start_line": 1, "end_line": 2}],
        "insufficient_context": False,
    })
    with patch("app.services.gemini_service._generate", return_value=model_reply), \
         patch.object(embedding_service, "embed_text", return_value=_fake_vectors(["password"])[0]), \
         TestClient(app) as client:
        r = client.post("/api/chat", json={"repository_id": repo.id, "message": "How are passwords checked?"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert [(c["file_path"], c["start_line"], c["end_line"]) for c in body["citations"]] == [("app/auth.py", 5, 7)]
    assert body["citations"][0]["snippet"].startswith("def check_password")

    # Citations survive a reload of the conversation.
    with TestClient(app) as client:
        saved = client.get(f"/api/conversations/{body['conversation_id']}/messages").json()
    assert saved[-1]["citations"] == body["citations"]

    # The cited lines match what the code explorer serves for the same range.
    with TestClient(app) as client:
        src = client.get(f"/api/repositories/{repo.id}/files/content",
                         params={"path": "app/auth.py", "start_line": 5, "end_line": 7}).json()
    assert src["content"].startswith("def check_password")


def test_pipeline_without_embeddings_is_keyword_only_not_fake():
    create_tables()
    vector_service.init_vector_service()
    tar = _tarball()
    real_client = httpx.Client

    def client_factory(*a, **kw):
        kw["transport"] = httpx.MockTransport(lambda request: httpx.Response(200, content=tar))
        return real_client(*a, **kw)

    db = SessionLocal()
    repo = Repository(id=str(uuid.uuid4()), github_url="https://github.com/demo/kw", owner="demo",
                      name="kw", default_branch="main", status="pending")
    db.add(repo)
    db.commit()
    with patch.object(github_service.httpx, "Client", side_effect=client_factory):
        indexing_worker.run_pipeline(repo.id)  # GEMINI_API_KEY is empty in tests
    db.refresh(repo)
    assert repo.status == "completed"
    assert repo.total_chunks > 0 and repo.embedded_chunks == 0
    assert vector_service._get_collection().get(where={"repository_id": repo.id})["ids"] == []
    assert retrieval_service.retrieve(db, repo.id, "check_password", None)[0].file_path == "app/auth.py"
    db.close()
