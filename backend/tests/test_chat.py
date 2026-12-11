from __future__ import annotations

import uuid
from datetime import datetime
from unittest.mock import MagicMock, patch

import pytest
from fastapi import HTTPException

from app.models.repository import Repository
from app.models.conversation import Conversation, Message
from app.schemas.chat import ChatResponse, Citation
from app.services.gemini_service import AssistantOutput
from app.services.retrieval_service import RankedChunk


def _make_repo(status="completed") -> Repository:
    repo = Repository()
    repo.id = str(uuid.uuid4())
    repo.owner = "testowner"
    repo.name = "testrepo"
    repo.github_url = "https://github.com/testowner/testrepo"
    repo.status = status
    repo.total_files = 10
    repo.indexed_files = 10
    repo.total_chunks = 100
    repo.created_at = datetime.utcnow()
    repo.updated_at = datetime.utcnow()
    return repo


def _make_conv(repo_id: str) -> Conversation:
    conv = Conversation()
    conv.id = str(uuid.uuid4())
    conv.repository_id = repo_id
    conv.created_at = datetime.utcnow()
    conv.updated_at = datetime.utcnow()
    return conv


def _make_chunk(chunk_id: str, file_path: str = "file.py") -> RankedChunk:
    return RankedChunk(
        chunk_id=chunk_id,
        file_path=file_path,
        language="python",
        start_line=1,
        end_line=20,
        content="def foo(): pass",
        score=0.9,
    )


class MockDB:
    """Minimal mock of SQLAlchemy Session."""
    def __init__(self, repo=None, conv=None, messages=None):
        self._repo = repo
        self._conv = conv
        self._messages = messages or []
        self.added = []
        self.committed = False
        self.flushed = False

    def get(self, model, id):
        if model == Repository:
            return self._repo
        if model == Conversation:
            return self._conv
        return None

    def query(self, model):
        return self

    def filter(self, *args, **kwargs):
        return self

    def order_by(self, *args):
        return self

    def all(self):
        return self._messages

    def add(self, obj):
        self.added.append(obj)

    def flush(self):
        self.flushed = True

    def commit(self):
        self.committed = True

    def refresh(self, obj):
        pass


class TestChatService:
    def test_409_when_repo_not_completed(self):
        """Should raise 409 when repo status is not completed."""
        from app.services.chat_service import handle_chat

        repo = _make_repo(status="processing")
        db = MockDB(repo=repo)

        with pytest.raises(HTTPException) as exc_info:
            handle_chat(db, repo.id, None, "What does this repo do?")

        assert exc_info.value.status_code == 409

    def test_409_when_repo_pending(self):
        """Should raise 409 when repo status is pending."""
        from app.services.chat_service import handle_chat

        repo = _make_repo(status="pending")
        db = MockDB(repo=repo)

        with pytest.raises(HTTPException) as exc_info:
            handle_chat(db, repo.id, None, "query")

        assert exc_info.value.status_code == 409

    def test_404_when_repo_not_found(self):
        """Should raise 404 when repo does not exist."""
        from app.services.chat_service import handle_chat

        db = MockDB(repo=None)

        with pytest.raises(HTTPException) as exc_info:
            handle_chat(db, "nonexistent-id", None, "query")

        assert exc_info.value.status_code == 404

    def test_422_empty_message(self):
        """Should raise 422 when message is empty or whitespace."""
        from app.services.chat_service import handle_chat

        repo = _make_repo(status="completed")
        db = MockDB(repo=repo)

        with pytest.raises(HTTPException) as exc_info:
            handle_chat(db, repo.id, None, "   ")

        assert exc_info.value.status_code == 422

    def test_422_empty_string_message(self):
        """Should raise 422 for empty string message."""
        from app.services.chat_service import handle_chat

        repo = _make_repo(status="completed")
        db = MockDB(repo=repo)

        with pytest.raises(HTTPException) as exc_info:
            handle_chat(db, repo.id, None, "")

        assert exc_info.value.status_code == 422

    def test_hallucinated_citation_dropped(self):
        """Citations not in retrieved chunks must be dropped."""
        from app.services.chat_service import handle_chat

        repo = _make_repo(status="completed")
        conv = _make_conv(repo.id)
        db = MockDB(repo=repo, conv=conv)

        real_chunk = _make_chunk("real-chunk-id", "real_file.py")
        fake_chunk_id = "hallucinated-id-does-not-exist"

        with patch("app.services.chat_service.embedding_service.embed_text") as mock_embed, \
             patch("app.services.chat_service.retrieval_service.retrieve") as mock_retrieve, \
             patch("app.services.chat_service.gemini_service.answer") as mock_answer:

            mock_embed.return_value = [0.1] * 768
            mock_retrieve.return_value = [real_chunk]
            mock_answer.return_value = AssistantOutput(
                answer="The repo does X",
                citation_source_ids=["real-chunk-id", fake_chunk_id],  # hallucinated id included
                insufficient_context=False,
            )

            result = handle_chat(db, repo.id, conv.id, "What does this repo do?")

        assert isinstance(result, ChatResponse)
        citation_ids = [c.chunk_id for c in result.citations]
        assert "real-chunk-id" in citation_ids
        assert fake_chunk_id not in citation_ids

    def test_messages_persisted(self):
        """User and assistant messages should be persisted to DB."""
        from app.services.chat_service import handle_chat

        repo = _make_repo(status="completed")
        conv = _make_conv(repo.id)
        db = MockDB(repo=repo, conv=conv)

        chunk = _make_chunk("chunk1")

        with patch("app.services.chat_service.embedding_service.embed_text") as mock_embed, \
             patch("app.services.chat_service.retrieval_service.retrieve") as mock_retrieve, \
             patch("app.services.chat_service.gemini_service.answer") as mock_answer:

            mock_embed.return_value = [0.1] * 768
            mock_retrieve.return_value = [chunk]
            mock_answer.return_value = AssistantOutput(
                answer="Here is the answer",
                citation_source_ids=["chunk1"],
                insufficient_context=False,
            )

            result = handle_chat(db, repo.id, conv.id, "What is this?")

        # Two messages should have been added: user + assistant
        added_messages = [obj for obj in db.added if isinstance(obj, Message)]
        assert len(added_messages) == 2
        roles = [m.role for m in added_messages]
        assert "user" in roles
        assert "assistant" in roles
        assert db.committed

    def test_insufficient_context_returns_200(self):
        """insufficient_context=True should return 200, not raise an error."""
        from app.services.chat_service import handle_chat

        repo = _make_repo(status="completed")
        conv = _make_conv(repo.id)
        db = MockDB(repo=repo, conv=conv)

        with patch("app.services.chat_service.embedding_service.embed_text") as mock_embed, \
             patch("app.services.chat_service.retrieval_service.retrieve") as mock_retrieve, \
             patch("app.services.chat_service.gemini_service.answer") as mock_answer:

            mock_embed.return_value = [0.1] * 768
            mock_retrieve.return_value = []
            mock_answer.return_value = AssistantOutput(
                answer="I don't have enough context to answer this question.",
                citation_source_ids=[],
                insufficient_context=True,
            )

            result = handle_chat(db, repo.id, conv.id, "Tell me about XYZ feature")

        assert isinstance(result, ChatResponse)
        assert result.insufficient_context is True
        assert result.citations == []

    def test_new_conversation_created_when_none(self):
        """When conversation_id is None, a new conversation should be created."""
        from app.services.chat_service import handle_chat

        repo = _make_repo(status="completed")
        db = MockDB(repo=repo, conv=None)  # No existing conversation

        chunk = _make_chunk("chunk1")

        with patch("app.services.chat_service.embedding_service.embed_text") as mock_embed, \
             patch("app.services.chat_service.retrieval_service.retrieve") as mock_retrieve, \
             patch("app.services.chat_service.gemini_service.answer") as mock_answer:

            mock_embed.return_value = [0.1] * 768
            mock_retrieve.return_value = [chunk]
            mock_answer.return_value = AssistantOutput(
                answer="Answer",
                citation_source_ids=[],
                insufficient_context=False,
            )

            result = handle_chat(db, repo.id, None, "Hello?")

        assert result.conversation_id is not None
        # A Conversation object should have been added
        added_convs = [obj for obj in db.added if isinstance(obj, Conversation)]
        assert len(added_convs) == 1
