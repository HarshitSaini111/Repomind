from __future__ import annotations

import hashlib
import logging
import math
import threading
import time
from typing import List

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

# Semaphore to limit concurrent embedding calls
_semaphore = threading.Semaphore(4)
_quota_backoff_until: float = 0.0

API_BASE = "https://generativelanguage.googleapis.com/v1beta"


class EmbeddingError(Exception):
    pass


def _fallback_embedding(text: str, dim: int = 768) -> List[float]:
    """Generate a deterministic normalized vector as a fallback when API quota is exhausted."""
    vec = [0.0] * dim
    words = text.split()
    if not words:
        vec[0] = 1.0
        return vec
    for word in words:
        h = int(hashlib.sha256(word.encode("utf-8", errors="ignore")).hexdigest(), 16)
        idx = h % dim
        vec[idx] += 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


def embed_text(text: str, task_type: str = "RETRIEVAL_DOCUMENT") -> List[float]:
    """Embed a single text string using Gemini REST API. Returns list of 768 floats."""
    global _quota_backoff_until
    if time.time() < _quota_backoff_until:
        return _fallback_embedding(text, settings.EMBEDDING_DIMENSIONS)

    model_name = settings.GEMINI_EMBEDDING_MODEL.replace("models/", "")
    url = f"{API_BASE}/models/{model_name}:embedContent?key={settings.GEMINI_API_KEY}"
    payload = {
        "model": f"models/{model_name}",
        "content": {"parts": [{"text": text[:20000]}]},
        "outputDimensionality": settings.EMBEDDING_DIMENSIONS,
    }

    max_retries = 2
    for attempt in range(max_retries):
        try:
            with _semaphore:
                with httpx.Client(timeout=15.0) as client:
                    resp = client.post(url, json=payload)

            if resp.status_code == 200:
                values = resp.json().get("embedding", {}).get("values", [])
                if len(values) == settings.EMBEDDING_DIMENSIONS:
                    return values
            elif resp.status_code == 429:
                _quota_backoff_until = time.time() + 60.0
                logger.warning("Gemini embedding rate limit hit (429). Cooldown 60s.")
                return _fallback_embedding(text, settings.EMBEDDING_DIMENSIONS)
            else:
                logger.warning(f"Embedding API returned status {resp.status_code}: {resp.text[:200]}")
        except Exception as e:
            logger.warning(f"Embedding request attempt {attempt + 1} failed: {e}")
            time.sleep(0.5 * (attempt + 1))

    return _fallback_embedding(text, settings.EMBEDDING_DIMENSIONS)


def embed_batch(texts: List[str], task_type: str = "RETRIEVAL_DOCUMENT") -> List[List[float]]:
    """Embed a batch of texts using Gemini REST API with fallback."""
    global _quota_backoff_until
    if not texts:
        return []

    if time.time() < _quota_backoff_until:
        return [_fallback_embedding(t, settings.EMBEDDING_DIMENSIONS) for t in texts]

    model_name = settings.GEMINI_EMBEDDING_MODEL.replace("models/", "")
    url = f"{API_BASE}/models/{model_name}:batchEmbedContents?key={settings.GEMINI_API_KEY}"

    sub_batch_size = 20
    results: List[List[float]] = []

    for i in range(0, len(texts), sub_batch_size):
        chunk = texts[i:i + sub_batch_size]
        if time.time() < _quota_backoff_until:
            results.extend([_fallback_embedding(t, settings.EMBEDDING_DIMENSIONS) for t in chunk])
            continue

        requests_payload = [
            {
                "model": f"models/{model_name}",
                "content": {"parts": [{"text": t[:20000]}]},
                "outputDimensionality": settings.EMBEDDING_DIMENSIONS,
            }
            for t in chunk
        ]

        try:
            with _semaphore:
                with httpx.Client(timeout=30.0) as client:
                    resp = client.post(url, json={"requests": requests_payload})

            if resp.status_code == 200:
                embeddings_data = resp.json().get("embeddings", [])
                batch_vectors = [item.get("values", []) for item in embeddings_data]
                if len(batch_vectors) == len(chunk) and all(len(v) == settings.EMBEDDING_DIMENSIONS for v in batch_vectors):
                    results.extend(batch_vectors)
                    continue

            logger.warning(f"Batch embedding returned status {resp.status_code}. Using fallback for batch.")
            results.extend([_fallback_embedding(t, settings.EMBEDDING_DIMENSIONS) for t in chunk])
        except Exception as e:
            logger.warning(f"Batch embedding exception: {e}. Using fallback.")
            results.extend([_fallback_embedding(t, settings.EMBEDDING_DIMENSIONS) for t in chunk])

    return results
