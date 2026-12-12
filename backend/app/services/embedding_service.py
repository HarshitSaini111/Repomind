from __future__ import annotations

import logging
import threading
import time
from typing import List, Optional

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

# Limit concurrent embedding calls across indexing workers and chat requests.
_semaphore = threading.Semaphore(4)
_quota_backoff_until: float = 0.0

API_BASE = "https://generativelanguage.googleapis.com/v1beta"
_SUB_BATCH = 20

# Failure is reported as None instead of a made-up vector: a chunk without an
# embedding stays keyword (FTS5) searchable, and a query without one skips the
# semantic half of hybrid retrieval. Mixing fake vectors into the index would
# silently corrupt cosine search.


def _model() -> str:
    return settings.GEMINI_EMBEDDING_MODEL.replace("models/", "")


def _request(text: str, task_type: str) -> dict:
    return {
        "model": f"models/{_model()}",
        "content": {"parts": [{"text": text[:20000]}]},
        "taskType": task_type,
        "outputDimensionality": settings.EMBEDDING_DIMENSIONS,
    }


def _available() -> bool:
    return bool(settings.GEMINI_API_KEY) and time.time() >= _quota_backoff_until


def _post(path: str, body: dict, timeout: float) -> Optional[dict]:
    global _quota_backoff_until
    try:
        with _semaphore:
            with httpx.Client(timeout=timeout) as client:
                resp = client.post(
                    f"{API_BASE}/models/{_model()}:{path}",
                    json=body,
                    headers={"x-goog-api-key": settings.GEMINI_API_KEY},
                )
    except httpx.HTTPError as e:
        logger.warning("Embedding request failed: %s", type(e).__name__)
        return None
    if resp.status_code == 429:
        _quota_backoff_until = time.time() + 60.0
        logger.warning("Gemini embedding quota hit (429); semantic search paused for 60s")
        return None
    if resp.status_code != 200:
        logger.warning("Embedding API returned HTTP %s", resp.status_code)
        return None
    return resp.json()


def embed_text(text: str, task_type: str = "RETRIEVAL_QUERY") -> Optional[List[float]]:
    """Embed one string. Returns None when embeddings are unavailable."""
    if not _available():
        return None
    data = _post("embedContent", _request(text, task_type), timeout=15.0)
    values = ((data or {}).get("embedding") or {}).get("values") or []
    return values if len(values) == settings.EMBEDDING_DIMENSIONS else None


def embed_batch(texts: List[str], task_type: str = "RETRIEVAL_DOCUMENT") -> List[Optional[List[float]]]:
    """Embed many strings; each position is a vector or None if that sub-batch failed."""
    results: List[Optional[List[float]]] = []
    for i in range(0, len(texts), _SUB_BATCH):
        chunk = texts[i:i + _SUB_BATCH]
        vectors: List[Optional[List[float]]] = [None] * len(chunk)
        if _available():
            data = _post(
                "batchEmbedContents",
                {"requests": [_request(t, task_type) for t in chunk]},
                timeout=30.0,
            )
            got = [e.get("values") or [] for e in (data or {}).get("embeddings", [])]
            if len(got) == len(chunk) and all(len(v) == settings.EMBEDDING_DIMENSIONS for v in got):
                vectors = got
        results.extend(vectors)
    return results
