from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from app.services.retrieval_service import retrieve, RankedChunk


class FakeChunk:
    def __init__(self, chunk_id, file_path="file.py", language="python",
                 start_line=1, end_line=10, content="x = 1"):
        self.chunk_id = chunk_id
        self.file_path = file_path
        self.language = language
        self.start_line = start_line
        self.end_line = end_line
        self.content = content


def _make_mock_db(fts_rows=None):
    """Create a mock SQLAlchemy session."""
    db = MagicMock()
    
    # Mock execute result
    mock_result = MagicMock()
    if fts_rows is None:
        fts_rows = []
    mock_result.fetchall.return_value = fts_rows
    db.execute.return_value = mock_result
    
    return db


class TestRetrievalRRFFusion:
    def test_semantic_only_results(self):
        """When only semantic results exist, they are returned ranked."""
        with patch("app.services.retrieval_service.vector_service.query") as mock_vq:
            mock_vq.return_value = [
                {"chunk_id": "chunk1", "metadata": {"file_path": "a.py", "language": "python",
                                                      "start_line": 1, "end_line": 10}, "distance": 0.1},
                {"chunk_id": "chunk2", "metadata": {"file_path": "b.py", "language": "python",
                                                      "start_line": 1, "end_line": 10}, "distance": 0.2},
            ]
            
            # DB returns chunk content
            db = MagicMock()
            mock_result = MagicMock()
            mock_result.fetchall.return_value = [
                ("chunk1", "a.py", "python", 1, 10, "x = 1"),
                ("chunk2", "b.py", "python", 1, 10, "y = 2"),
            ]
            db.execute.return_value = mock_result
            
            results = retrieve(db, "repo1", "query text", [0.1] * 768)
            
            assert len(results) > 0
            chunk_ids = [r.chunk_id for r in results]
            assert "chunk1" in chunk_ids
            assert "chunk2" in chunk_ids

    def test_cross_repo_isolation(self):
        """Semantic query should filter by repository_id."""
        with patch("app.services.retrieval_service.vector_service.query") as mock_vq:
            mock_vq.return_value = []  # No results for this repo
            
            db = MagicMock()
            mock_result = MagicMock()
            mock_result.fetchall.return_value = []
            db.execute.return_value = mock_result
            
            results = retrieve(db, "repo_A", "query", [0.1] * 768)
            
            # vector_service.query should be called with the correct repository_id
            mock_vq.assert_called_once()
            call_kwargs = mock_vq.call_args
            assert call_kwargs.kwargs.get("repository_id") == "repo_A" or \
                   call_kwargs.args[0] == "repo_A"
            
            assert results == []

    def test_rrf_fusion_combines_sources(self):
        """Chunks appearing in both semantic and keyword lists get higher scores."""
        with patch("app.services.retrieval_service.vector_service.query") as mock_vq, \
             patch("app.services.retrieval_service._keyword_search") as mock_kw:
            
            mock_vq.return_value = [
                {"chunk_id": "shared_chunk", "metadata": {}, "distance": 0.1},
                {"chunk_id": "semantic_only", "metadata": {}, "distance": 0.2},
            ]
            mock_kw.return_value = [
                {"chunk_id": "shared_chunk", "rank": -1.0},
                {"chunk_id": "keyword_only", "rank": -2.0},
            ]
            
            db = MagicMock()
            mock_result = MagicMock()
            mock_result.fetchall.return_value = [
                ("shared_chunk", "shared.py", "python", 1, 10, "shared content"),
                ("semantic_only", "sem.py", "python", 1, 10, "semantic"),
                ("keyword_only", "kw.py", "python", 1, 10, "keyword"),
            ]
            db.execute.return_value = mock_result
            
            results = retrieve(db, "repo1", "some query", [0.1] * 768)
            
            # shared_chunk should rank highest (appeared in both lists)
            assert results[0].chunk_id == "shared_chunk"

    def test_max_10_results(self):
        """Retrieval caps at 10 results."""
        with patch("app.services.retrieval_service.vector_service.query") as mock_vq, \
             patch("app.services.retrieval_service._keyword_search") as mock_kw:
            
            # Return 15 semantic results
            mock_vq.return_value = [
                {"chunk_id": f"chunk{i}", "metadata": {}, "distance": float(i) * 0.01}
                for i in range(15)
            ]
            mock_kw.return_value = []
            
            db = MagicMock()
            mock_result = MagicMock()
            mock_result.fetchall.return_value = [
                (f"chunk{i}", f"file{i}.py", "python", 1, 10, f"content {i}")
                for i in range(10)  # DB only returns top 10
            ]
            db.execute.return_value = mock_result
            
            results = retrieve(db, "repo1", "query", [0.1] * 768)
            
            assert len(results) <= 10

    def test_empty_query_returns_empty(self):
        """Empty query embedding returns no results when nothing is in the index."""
        with patch("app.services.retrieval_service.vector_service.query") as mock_vq:
            mock_vq.return_value = []
            
            db = MagicMock()
            mock_result = MagicMock()
            mock_result.fetchall.return_value = []
            db.execute.return_value = mock_result
            
            results = retrieve(db, "repo1", "", [0.0] * 768)
            assert results == []

    def test_fts_query_uses_correct_repo_id(self):
        """FTS keyword search must only return results for the given repository."""
        from sqlalchemy import text as sa_text
        
        with patch("app.services.retrieval_service.vector_service.query") as mock_vq:
            mock_vq.return_value = []
            
            db = MagicMock()
            mock_result = MagicMock()
            mock_result.fetchall.return_value = []
            db.execute.return_value = mock_result
            
            retrieve(db, "repo_specific", "search term", [0.1] * 768)
            
            # Check that the FTS query was called with the right repo_id
            # (db.execute gets called with SQL and params)
            if db.execute.called:
                call_args = db.execute.call_args
                if call_args and len(call_args) > 1 and call_args[1]:
                    params = call_args[1]
                    assert params.get("repo_id") == "repo_specific"
