from __future__ import annotations

import logging
from typing import List, Dict, Any, Optional

import chromadb

from app.core.config import settings

logger = logging.getLogger(__name__)

_client: Optional[chromadb.PersistentClient] = None
_collection = None


def _get_collection():
    global _client, _collection
    if _collection is None:
        chroma_path = str(settings.get_chroma_path())
        _client = chromadb.PersistentClient(path=chroma_path)
        _collection = _client.get_or_create_collection(
            name="code_chunks",
            metadata={"hnsw:space": "cosine"},
        )
    return _collection


def init_vector_service():
    """Initialize the vector service (call at startup)."""
    _get_collection()
    logger.info("Vector service initialized")


def add(
    repository_id: str,
    chunks: List[Any],
    embeddings: List[List[float]],
) -> None:
    """
    Add chunks and their embeddings to ChromaDB.
    chunks: list of objects with .id, .content, .file_path, .language, .start_line, .end_line
    """
    collection = _get_collection()

    if not chunks:
        return

    ids = [c.id for c in chunks]
    documents = [c.content for c in chunks]
    metadatas = [
        {
            "repository_id": repository_id,
            "file_path": c.file_path,
            "language": c.language or "",
            "start_line": c.start_line,
            "end_line": c.end_line,
        }
        for c in chunks
    ]

    # ChromaDB add in batches of 500 to avoid limits
    batch_size = 500
    for i in range(0, len(ids), batch_size):
        collection.add(
            ids=ids[i:i + batch_size],
            documents=documents[i:i + batch_size],
            embeddings=embeddings[i:i + batch_size],
            metadatas=metadatas[i:i + batch_size],
        )


def query(
    repository_id: str,
    query_embedding: List[float],
    k: int = 8,
) -> List[Dict[str, Any]]:
    """
    Query ChromaDB for similar chunks in this repository.
    Returns list of dicts with chunk_id and metadata.
    """
    collection = _get_collection()

    try:
        count = collection.count()
        if count == 0:
            return []
        actual_k = min(k, count)
        results = collection.query(
            query_embeddings=[query_embedding],
            n_results=actual_k,
            where={"repository_id": repository_id},
        )
    except Exception as e:
        logger.warning(f"Vector query error: {e}")
        return []

    hits = []
    if results and results.get("ids") and results["ids"]:
        ids_list = results["ids"][0]
        metadatas_list = results.get("metadatas", [[]])[0]
        distances_list = results.get("distances", [[]])[0]

        for chunk_id, meta, dist in zip(ids_list, metadatas_list, distances_list):
            hits.append({
                "chunk_id": chunk_id,
                "metadata": meta,
                "distance": dist,
            })

    return hits


def delete_repository(repository_id: str) -> None:
    """Delete all vectors for a repository."""
    collection = _get_collection()
    try:
        collection.delete(where={"repository_id": repository_id})
    except Exception as e:
        logger.warning(f"Error deleting vectors for repo {repository_id}: {e}")
