from __future__ import annotations

import json
import logging
import uuid
from typing import Any, List, Optional, Tuple

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.repository import Repository
from app.models.repository_cache import RepositoryCache
from app.models.repository_file import RepositoryFile
from app.schemas.repository import (
    AnalyzeResponse,
    FileContentResponse,
    FileInfo,
    RepositoryDetailResponse,
    StatusResponse,
)
from app.services.github_service import (
    InvalidRepositoryURL,
    GitHubRateLimited,
    RepositoryNotFound,
    RepositoryTooLarge,
    fetch_metadata,
    fetch_head_commit,
    validate_github_url,
)
from app.workers import indexing_worker

logger = logging.getLogger(__name__)


def _repo_to_status(repo: Repository) -> StatusResponse:
    created = repo.created_at.isoformat() if hasattr(repo.created_at, "isoformat") else str(repo.created_at or "")
    updated = repo.updated_at.isoformat() if hasattr(repo.updated_at, "isoformat") else str(repo.updated_at or "")
    return StatusResponse(
        id=repo.id,
        repository_id=repo.id,
        status=repo.status,
        stage=repo.status,
        owner=repo.owner,
        name=repo.name,
        github_url=repo.github_url,
        total_files=repo.total_files or 0,
        indexed_files=repo.indexed_files or 0,
        total_chunks=repo.total_chunks or 0,
        embedded_chunks=getattr(repo, "embedded_chunks", 0) or 0,
        error_message=repo.error_message,
        created_at=created,
        updated_at=updated,
    )


def _repo_to_detail(repo: Repository) -> RepositoryDetailResponse:
    created = repo.created_at.isoformat() if hasattr(repo.created_at, "isoformat") else str(repo.created_at or "")
    updated = repo.updated_at.isoformat() if hasattr(repo.updated_at, "isoformat") else str(repo.updated_at or "")
    return RepositoryDetailResponse(
        id=repo.id,
        github_url=repo.github_url,
        owner=repo.owner,
        name=repo.name,
        description=repo.description,
        default_branch=repo.default_branch,
        commit_sha=repo.commit_sha,
        status=repo.status,
        total_files=repo.total_files or 0,
        indexed_files=repo.indexed_files or 0,
        total_chunks=repo.total_chunks or 0,
        embedded_chunks=getattr(repo, "embedded_chunks", 0) or 0,
        error_message=repo.error_message,
        created_at=created,
        updated_at=updated,
    )


def analyze(db: Session, github_url: str) -> AnalyzeResponse:
    """Validate, fetch metadata, create or reuse repo row, enqueue worker."""
    # Validate URL
    try:
        owner, name = validate_github_url(github_url)
    except InvalidRepositoryURL as e:
        raise HTTPException(status_code=422, detail={"code": "INVALID_URL", "message": str(e)})

    # Fetch GitHub metadata
    try:
        meta = fetch_metadata(owner, name)
    except RepositoryNotFound as e:
        raise HTTPException(status_code=404, detail={"code": "REPO_NOT_FOUND", "message": str(e)})
    except GitHubRateLimited as e:
        raise HTTPException(status_code=429, detail={"code": "RATE_LIMITED", "message": str(e)})
    except RepositoryTooLarge as e:
        raise HTTPException(status_code=422, detail={"code": "REPO_TOO_LARGE", "message": str(e)})

    # Check not private (GitHub API still returns 200 for public repos)
    if meta.get("private", False):
        raise HTTPException(
            status_code=422,
            detail={"code": "INVALID_URL", "message": "Private repositories are not supported"},
        )

    description = meta.get("description") or ""
    default_branch = meta.get("default_branch", "main")

    # Fetch head commit SHA
    try:
        commit_sha = fetch_head_commit(owner, name, default_branch)
    except Exception:
        commit_sha = None

    # Normalize URL
    normalized_url = f"https://github.com/{owner}/{name}"

    # Look for existing repo
    existing = (
        db.query(Repository)
        .filter(Repository.owner == owner, Repository.name == name)
        .first()
    )

    if existing:
        if existing.status == "failed":
            # Clean up failed repo and re-index
            existing.status = "pending"
            existing.error_message = None
            existing.total_files = 0
            existing.indexed_files = 0
            existing.total_chunks = 0
            existing.embedded_chunks = 0
            existing.commit_sha = commit_sha
            existing.description = description
            db.commit()
            db.refresh(existing)
            indexing_worker.enqueue(existing.id)
            return AnalyzeResponse(
                id=existing.id,
                repository_id=existing.id,
                status=existing.status,
                message="Repository re-indexing started",
            )
        # Already exists and not failed — return current status
        return AnalyzeResponse(
            id=existing.id,
            repository_id=existing.id,
            status=existing.status,
            message="Repository already indexed or in progress",
        )

    # Create new repo row
    repo_id = str(uuid.uuid4())
    repo = Repository(
        id=repo_id,
        github_url=normalized_url,
        owner=owner,
        name=name,
        description=description,
        default_branch=default_branch,
        commit_sha=commit_sha,
        status="pending",
    )
    db.add(repo)
    db.commit()
    db.refresh(repo)

    # Enqueue worker
    indexing_worker.enqueue(repo.id)

    return AnalyzeResponse(
        id=repo.id,
        repository_id=repo.id,
        status=repo.status,
        message="Repository indexing started",
    )


def get_status(db: Session, repo_id: str) -> StatusResponse:
    repo = db.get(Repository, repo_id)
    if repo is None:
        raise HTTPException(status_code=404, detail={"code": "REPO_NOT_FOUND", "message": "Repository not found"})
    return _repo_to_status(repo)


def get_detail(db: Session, repo_id: str) -> RepositoryDetailResponse:
    repo = db.get(Repository, repo_id)
    if repo is None:
        raise HTTPException(status_code=404, detail={"code": "REPO_NOT_FOUND", "message": "Repository not found"})
    return _repo_to_detail(repo)


def require_completed_repo(db: Session, repo_id: str) -> Repository:
    """Ensure repository exists and has completed indexing (404 / 409 otherwise)."""
    repo = db.get(Repository, repo_id)
    if repo is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "REPO_NOT_FOUND", "message": "Repository not found"},
        )
    if repo.status != "completed":
        raise HTTPException(
            status_code=409,
            detail={
                "code": "NOT_COMPLETED",
                "message": f"Repository is not ready yet. Current status: {repo.status}",
            },
        )
    return repo


def get_cached_payload(db: Session, repo_id: str, cache_key: str) -> Optional[Any]:
    """Read a cached JSON analysis payload if available."""
    row = (
        db.query(RepositoryCache)
        .filter(
            RepositoryCache.repository_id == repo_id,
            RepositoryCache.cache_key == cache_key,
        )
        .first()
    )
    if not row:
        return None
    try:
        return json.loads(row.payload)
    except Exception:
        return None


def set_cached_payload(db: Session, repo_id: str, cache_key: str, data: Any) -> None:
    """Persist a JSON analysis payload in SQLite cache."""
    serialized = json.dumps(data)
    row = (
        db.query(RepositoryCache)
        .filter(
            RepositoryCache.repository_id == repo_id,
            RepositoryCache.cache_key == cache_key,
        )
        .first()
    )
    if row:
        row.payload = serialized
    else:
        db.add(RepositoryCache(repository_id=repo_id, cache_key=cache_key, payload=serialized))
    db.commit()


def list_files(db: Session, repo_id: str) -> List[FileInfo]:
    repo = db.get(Repository, repo_id)
    if repo is None:
        raise HTTPException(status_code=404, detail={"code": "REPO_NOT_FOUND", "message": "Repository not found"})

    files = (
        db.query(RepositoryFile)
        .filter(RepositoryFile.repository_id == repo_id)
        .order_by(RepositoryFile.file_path)
        .all()
    )
    return [FileInfo(file_path=f.file_path, language=f.language, total_lines=f.total_lines) for f in files]


def list_files_paginated(
    db: Session,
    repo_id: str,
    search: Optional[str] = None,
    page: Optional[int] = None,
    page_size: Optional[int] = None,
) -> Tuple[List[FileInfo], int]:
    """List repository files with optional substring filtering and pagination."""
    repo = db.get(Repository, repo_id)
    if repo is None:
        raise HTTPException(status_code=404, detail={"code": "REPO_NOT_FOUND", "message": "Repository not found"})

    query = db.query(RepositoryFile).filter(RepositoryFile.repository_id == repo_id)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(RepositoryFile.file_path.ilike(pattern))

    total = query.count()
    query = query.order_by(RepositoryFile.file_path)

    if page is not None and page_size is not None:
        safe_page = max(1, page)
        safe_size = max(1, min(page_size, 500))
        query = query.offset((safe_page - 1) * safe_size).limit(safe_size)

    rows = query.all()
    return [FileInfo(file_path=f.file_path, language=f.language, total_lines=f.total_lines) for f in rows], total


def get_file_content(
    db: Session,
    repo_id: str,
    path: str,
    start_line: Optional[int],
    end_line: Optional[int],
) -> FileContentResponse:
    repo = db.get(Repository, repo_id)
    if repo is None:
        raise HTTPException(status_code=404, detail={"code": "REPO_NOT_FOUND", "message": "Repository not found"})

    # Prevent path traversal
    if ".." in path or path.startswith("/"):
        raise HTTPException(status_code=400, detail={"code": "INVALID_URL", "message": "Invalid file path"})

    file_obj = (
        db.query(RepositoryFile)
        .filter(
            RepositoryFile.repository_id == repo_id,
            RepositoryFile.file_path == path,
        )
        .first()
    )
    if file_obj is None:
        raise HTTPException(status_code=404, detail={"code": "FILE_NOT_FOUND", "message": f"File not found: {path}"})

    content = file_obj.content or ""
    lines = content.splitlines(keepends=True)
    total_lines = file_obj.total_lines or len(lines)

    # Clamp line range
    s = max(1, start_line) if start_line else 1
    e = min(total_lines, end_line) if end_line else total_lines

    if s > e:
        s = 1
        e = total_lines

    selected_lines = lines[s - 1:e]
    selected_content = "".join(selected_lines)

    return FileContentResponse(
        file_path=file_obj.file_path,
        language=file_obj.language,
        content=selected_content,
        start_line=s,
        end_line=e,
        total_lines=total_lines,
    )
