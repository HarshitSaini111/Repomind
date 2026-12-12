from __future__ import annotations

import logging
import os
import shutil
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import List

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.code_chunk import CodeChunk
from app.models.repository import Repository
from app.models.repository_cache import RepositoryCache
from app.models.repository_file import RepositoryFile
from app.services import embedding_service, vector_service
from app.services.chunking_service import chunk_file
from app.services.file_filter_service import filter_files, redact_secrets
from app.services.github_service import (
    GitHubRateLimited,
    RepositoryNotFound,
    RepositoryTooLarge,
    download_archive,
    extract_archive,
)

logger = logging.getLogger(__name__)

_executor = ThreadPoolExecutor(max_workers=2)


def enqueue(repository_id: str) -> None:
    """Submit the indexing pipeline to the thread pool."""
    _executor.submit(run_pipeline, repository_id)


def _update_status(db, repo: Repository, status: str, **kwargs) -> None:
    repo.status = status
    for k, v in kwargs.items():
        setattr(repo, k, v)
    db.commit()
    db.refresh(repo)


class IndexingTimeout(Exception):
    pass


def _check_deadline(deadline: float) -> None:
    if time.monotonic() > deadline:
        raise IndexingTimeout(f"Indexing exceeded the {settings.INDEX_TIMEOUT_SECONDS}s time limit")


def _public_error(e: Exception) -> str:
    """Message safe to show users: our own limit/validation errors verbatim, nothing internal."""
    if isinstance(e, (RepositoryNotFound, RepositoryTooLarge, GitHubRateLimited, IndexingTimeout)):
        return str(e)[:300]
    return "Indexing failed due to an internal error. Please try again later."


def run_pipeline(repository_id: str) -> None:
    """
    Full indexing pipeline for a repository.
    Runs in a thread pool worker.
    """
    db = SessionLocal()
    archive_path: str = ""
    extracted_path: str = ""

    try:
        repo: Repository = db.get(Repository, repository_id)
        if repo is None:
            logger.error(f"Repository {repository_id} not found in DB")
            return

        temp_dir = str(settings.get_temp_path())
        deadline = time.monotonic() + settings.INDEX_TIMEOUT_SECONDS

        # Clean up any existing or partial records for idempotency
        from sqlalchemy import text
        db.query(CodeChunk).filter(CodeChunk.repository_id == repository_id).delete()
        db.query(RepositoryFile).filter(RepositoryFile.repository_id == repository_id).delete()
        db.query(RepositoryCache).filter(RepositoryCache.repository_id == repository_id).delete()  # stale analyses
        try:
            db.execute(text("DELETE FROM code_chunks_fts WHERE repository_id = :repo_id"), {"repo_id": repository_id})
        except Exception:
            pass
        db.commit()
        try:
            vector_service.delete_repository(repository_id)
        except Exception:
            pass

        # --- Stage 1: Fetching ---
        _update_status(db, repo, "fetching")
        logger.info(f"[{repository_id}] Fetching archive for {repo.owner}/{repo.name}")

        archive_path = download_archive(
            owner=repo.owner,
            name=repo.name,
            branch=repo.default_branch or "main",
            dest_dir=temp_dir,
        )

        # --- Stage 2: Extracting ---
        _update_status(db, repo, "extracting")
        logger.info(f"[{repository_id}] Extracting archive")

        extract_dir = os.path.join(temp_dir, f"extract_{repository_id}")
        os.makedirs(extract_dir, exist_ok=True)
        extracted_path = extract_archive(archive_path, extract_dir)

        # --- Stage 3: Filtering ---
        _update_status(db, repo, "filtering")
        logger.info(f"[{repository_id}] Filtering files")

        candidates = filter_files(extracted_path)
        total_files = len(candidates)
        _update_status(db, repo, "filtering", total_files=total_files)
        logger.info(f"[{repository_id}] Found {total_files} files")

        # --- Stage 4: Processing ---
        _update_status(db, repo, "processing")
        logger.info(f"[{repository_id}] Processing files")

        all_chunks = []
        indexed_files = 0

        for i, candidate in enumerate(candidates):
            _check_deadline(deadline)
            try:
                with open(candidate.absolute_path, "r", encoding="utf-8", errors="replace") as f:
                    content = redact_secrets(f.read())
            except OSError as e:
                logger.warning(f"Cannot read {candidate.relative_path}: {e}")
                continue

            lines = content.splitlines(keepends=True)
            total_lines = len(lines)

            # Create RepositoryFile
            file_id = str(uuid.uuid4())
            repo_file = RepositoryFile(
                id=file_id,
                repository_id=repository_id,
                file_path=candidate.relative_path,
                language=candidate.language,
                content=content,
                total_lines=total_lines,
            )
            db.add(repo_file)

            # Chunk the file
            file_chunks = chunk_file(
                repo_id=repository_id,
                file_path=candidate.relative_path,
                language=candidate.language,
                lines=lines,
            )

            # Create CodeChunk rows
            for chunk in file_chunks:
                code_chunk = CodeChunk(
                    id=chunk.id,
                    repository_id=repository_id,
                    file_id=file_id,
                    file_path=chunk.file_path,
                    language=chunk.language,
                    start_line=chunk.start_line,
                    end_line=chunk.end_line,
                    content=chunk.content,
                    vector_id=chunk.id,
                )
                db.add(code_chunk)
                all_chunks.append(chunk)

                # Insert into FTS
                from sqlalchemy import text
                db.execute(
                    text("""
                        INSERT INTO code_chunks_fts (chunk_id, repository_id, content, file_path)
                        VALUES (:chunk_id, :repository_id, :content, :file_path)
                    """),
                    {
                        "chunk_id": chunk.id,
                        "repository_id": repository_id,
                        "content": chunk.content,
                        "file_path": chunk.file_path,
                    }
                )

            indexed_files += 1

            # Flush every 25 files
            if indexed_files % 25 == 0:
                db.commit()
                repo.indexed_files = indexed_files
                db.commit()
                logger.info(f"[{repository_id}] Processed {indexed_files}/{total_files} files")

        # Final flush after processing
        repo.indexed_files = indexed_files
        db.commit()
        logger.info(f"[{repository_id}] Processing complete: {indexed_files} files, {len(all_chunks)} chunks")

        # --- Stage 5: Embedding ---
        _update_status(db, repo, "embedding", total_chunks=len(all_chunks))
        logger.info(f"[{repository_id}] Embedding {len(all_chunks)} chunks")

        batch_size = 100
        embedded = 0
        for batch_start in range(0, len(all_chunks), batch_size):
            _check_deadline(deadline)
            batch = all_chunks[batch_start:batch_start + batch_size]
            embeddings = embedding_service.embed_batch([c.content for c in batch], task_type="RETRIEVAL_DOCUMENT")
            # Only real vectors go into Chroma; failed chunks stay keyword-searchable.
            pairs = [(c, e) for c, e in zip(batch, embeddings) if e]
            if pairs:
                vector_service.add(repository_id, [c for c, _ in pairs], [e for _, e in pairs])
            embedded += len(pairs)
            logger.info(f"[{repository_id}] Embedded {embedded}/{len(all_chunks)}")
        if embedded < len(all_chunks):
            logger.warning(
                f"[{repository_id}] {len(all_chunks) - embedded} chunks have no embedding "
                "(no GEMINI_API_KEY or quota); they are searchable by keyword only"
            )

        # --- Stage 6: Building Index ---
        _update_status(db, repo, "building_index")
        logger.info(f"[{repository_id}] Building index complete")

        # Mark completed
        _update_status(
            db, repo, "completed",
            commit_sha=repo.commit_sha,
            total_chunks=len(all_chunks),
            embedded_chunks=embedded,
        )
        logger.info(f"[{repository_id}] Indexing complete!")

    except Exception as e:
        logger.error(f"[{repository_id}] Indexing failed: {e}", exc_info=True)
        try:
            repo = db.get(Repository, repository_id)
            if repo:
                repo.status = "failed"
                repo.error_message = _public_error(e)
                db.commit()
        except Exception as db_err:
            logger.error(f"[{repository_id}] Failed to update error status: {db_err}")
    finally:
        # Cleanup temp files
        try:
            if archive_path and os.path.exists(archive_path):
                os.remove(archive_path)
        except Exception:
            pass
        # Always remove this run's extraction dir, even if extraction failed half-way.
        shutil.rmtree(os.path.join(str(settings.get_temp_path()), f"extract_{repository_id}"), ignore_errors=True)
        try:
            db.close()
        except Exception:
            pass


def shutdown():
    """Shutdown the thread pool executor."""
    _executor.shutdown(wait=False)
