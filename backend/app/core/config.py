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

    # Retrieval
    SEMANTIC_K: int = 8
    KEYWORD_K: int = 8
    CHAT_HISTORY_LIMIT: int = 10



    # Auth
    JWT_SECRET_KEY: str = "repomind-secret-key-production-safe-2024"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_SECONDS: int = 60 * 60 * 24 * 7  # 7 days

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
