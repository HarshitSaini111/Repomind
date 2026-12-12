from __future__ import annotations

import os
from pathlib import Path
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=os.path.join(os.path.dirname(__file__), "..", "..", ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )
    # Gemini
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-flash-lite-latest"
    GEMINI_EMBEDDING_MODEL: str = "models/gemini-embedding-001"
    EMBEDDING_DIMENSIONS: int = 768

    # Database
    DATABASE_URL: str = "sqlite:///./repomind.db"

    # ChromaDB
    CHROMA_PERSIST_DIRECTORY: str = "../data/chroma"

    # Temp storage
    TEMP_REPOSITORY_DIRECTORY: str = "../data/temp"

    # GitHub (optional PAT increases API rate limit from 60 to 5000 req/hr)
    GITHUB_TOKEN: str = ""

    # CORS (comma-separated origins allowed)
    FRONTEND_ORIGIN: str = "http://localhost:5173"

    # Limits
    ARCHIVE_MAX_MB: int = 100
    MAX_FILES: int = 2000
    MAX_FILE_KB: int = 500
    MAX_TOTAL_CONTENT_MB: int = 30
    MAX_EXTRACTED_MB: int = 300          # uncompressed bytes written to disk
    MAX_ARCHIVE_MEMBERS: int = 50000     # entries in the tarball
    DOWNLOAD_TIMEOUT_SECONDS: int = 120  # wall clock for the archive download
    INDEX_TIMEOUT_SECONDS: int = 900     # wall clock for the whole pipeline

    # Rate limits (requests per minute per client IP)
    RATE_LIMIT_ANALYZE_PER_MIN: int = 5
    RATE_LIMIT_LLM_PER_MIN: int = 20
    RATE_LIMIT_DEFAULT_PER_MIN: int = 240
    TRUST_PROXY_HEADERS: bool = False    # only enable behind a trusted reverse proxy

    # Retrieval
    SEMANTIC_K: int = 8
    KEYWORD_K: int = 8
    CHAT_HISTORY_LIMIT: int = 10




    def get_database_url(self) -> str:
        # Resolve a relative sqlite path against backend/, not the process cwd.
        prefix = "sqlite:///"
        if self.DATABASE_URL.startswith(prefix) and not self.DATABASE_URL.startswith(prefix + "/"):
            rel = self.DATABASE_URL[len(prefix):]
            if rel != ":memory:":
                return prefix + str((Path(__file__).parent.parent.parent / rel).resolve())
        return self.DATABASE_URL

    def get_chroma_path(self) -> Path:
        base = Path(__file__).parent.parent.parent
        p = Path(self.CHROMA_PERSIST_DIRECTORY)
        if not p.is_absolute():
            p = base / p
        p.mkdir(parents=True, exist_ok=True)
        return p

    def get_temp_path(self) -> Path:
        base = Path(__file__).parent.parent.parent
        p = Path(self.TEMP_REPOSITORY_DIRECTORY)
        if not p.is_absolute():
            p = base / p
        p.mkdir(parents=True, exist_ok=True)
        return p


settings = Settings()

