from __future__ import annotations

import os
import tempfile

# Isolate the whole test run before `app` is imported: throwaway SQLite + Chroma +
# temp dirs, and no API keys, so tests never touch the real DB or call Gemini/GitHub.
_TMP = tempfile.mkdtemp(prefix="repomind-tests-")
os.environ.update({
    "DATABASE_URL": f"sqlite:///{_TMP}/test.db",
    "CHROMA_PERSIST_DIRECTORY": f"{_TMP}/chroma",
    "TEMP_REPOSITORY_DIRECTORY": f"{_TMP}/temp",
    "GEMINI_API_KEY": "",
    "GITHUB_TOKEN": "",
    "FRONTEND_ORIGIN": "http://localhost:5173",
})

import pytest  # noqa: E402

from app.core.rate_limit import limiter  # noqa: E402


@pytest.fixture(autouse=True)
def _reset_rate_limiter():
    limiter.reset()
    yield
    limiter.reset()
