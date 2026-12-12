from __future__ import annotations

import threading
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Optional, Tuple

from starlette.requests import Request

from app.core.config import settings

# shortcut: in-memory sliding window per process; with several workers/replicas each
# keeps its own counts. Move to Redis if RepoMind ever runs multi-process.


def _bucket(request: Request) -> Optional[Tuple[str, int]]:
    """Return (bucket name, limit per minute) for a request, or None to skip limiting."""
    path, method = request.url.path, request.method
    if not path.startswith("/api/") or path == "/api/health":
        return None
    if method == "POST" and path in ("/api/repositories/analyze", "/api/repositories"):
        return "analyze", settings.RATE_LIMIT_ANALYZE_PER_MIN
    if method == "POST" and (
        path == "/api/chat"
        or path.endswith(("/chat", "/investigate", "/documentation/generate"))
    ):
        return "llm", settings.RATE_LIMIT_LLM_PER_MIN
    if path.endswith("/overview") and request.query_params.get("refresh") in ("1", "true"):
        return "llm", settings.RATE_LIMIT_LLM_PER_MIN
    return "default", settings.RATE_LIMIT_DEFAULT_PER_MIN


def client_ip(request: Request) -> str:
    if settings.TRUST_PROXY_HEADERS:
        forwarded = request.headers.get("x-forwarded-for", "")
        if forwarded:
            return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


class RateLimiter:
    def __init__(self, window_seconds: float = 60.0) -> None:
        self.window = window_seconds
        self._hits: Dict[Tuple[str, str], Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, request: Request) -> Optional[int]:
        """Record the request. Returns seconds to wait if over the limit, else None."""
        bucket = _bucket(request)
        if bucket is None:
            return None
        name, limit = bucket
        key = (client_ip(request), name)
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and now - hits[0] > self.window:
                hits.popleft()
            if len(hits) >= limit:
                return max(1, int(self.window - (now - hits[0])) + 1)
            hits.append(now)
            if len(self._hits) > 10000:  # drop idle keys so memory stays bounded
                for k in [k for k, v in self._hits.items() if not v]:
                    del self._hits[k]
        return None

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()
