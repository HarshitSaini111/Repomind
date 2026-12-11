from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.repository import (
    AnalyzeRequest,
    AnalyzeResponse,
    FileContentResponse,
    FileInfo,
    FileListResponse,
    RepositoryDetailResponse,
    StatusResponse,
)
from app.services import repository_service

router = APIRouter()


@router.post("/repositories/analyze", response_model=AnalyzeResponse, status_code=202)
@router.post("/repositories", response_model=AnalyzeResponse, status_code=202)
def analyze_repository(
    request: AnalyzeRequest,
    db: Session = Depends(get_db),
) -> AnalyzeResponse:
    return repository_service.analyze(db, request.github_url)


@router.get("/repositories/{repository_id}/status", response_model=StatusResponse)
def get_repository_status(
    repository_id: str,
    db: Session = Depends(get_db),
) -> StatusResponse:
    return repository_service.get_status(db, repository_id)


@router.get("/repositories/{repository_id}", response_model=RepositoryDetailResponse)
def get_repository_detail(
    repository_id: str,
    db: Session = Depends(get_db),
) -> RepositoryDetailResponse:
    return repository_service.get_detail(db, repository_id)


@router.get("/repositories/{repository_id}/files", response_model=FileListResponse)
def list_repository_files(
    repository_id: str,
    search: Optional[str] = None,
    page: Optional[int] = None,
    page_size: Optional[int] = None,
    db: Session = Depends(get_db),
) -> FileListResponse:
    if search is None and page is None and page_size is None:
        files = repository_service.list_files(db, repository_id)
        return FileListResponse(
            repository_id=repository_id,
            files=files,
            total=len(files),
        )

    files, total = repository_service.list_files_paginated(
        db, repository_id, search=search, page=page, page_size=page_size
    )
    has_more = None
    if page is not None and page_size is not None:
        has_more = (max(1, page) * max(1, min(page_size, 500))) < total
    return FileListResponse(
        repository_id=repository_id,
        files=files,
        total=total,
        page=page,
        page_size=page_size,
        has_more=has_more,
    )


@router.get("/repositories/{repository_id}/files/content", response_model=FileContentResponse)
def get_file_content(
    repository_id: str,
    path: Optional[str] = None,
    file_path: Optional[str] = None,
    start_line: Optional[int] = None,
    end_line: Optional[int] = None,
    db: Session = Depends(get_db),
) -> FileContentResponse:
    target_path = path or file_path
    if not target_path:
        raise HTTPException(status_code=422, detail={"code": "missing_path", "message": "path or file_path query parameter is required"})
    return repository_service.get_file_content(db, repository_id, target_path, start_line, end_line)
