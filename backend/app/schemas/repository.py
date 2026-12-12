from __future__ import annotations

from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, Field


class ErrorCode(str, Enum):
    INVALID_URL = "INVALID_URL"
    REPO_NOT_FOUND = "REPO_NOT_FOUND"
    REPO_TOO_LARGE = "REPO_TOO_LARGE"
    RATE_LIMITED = "RATE_LIMITED"
    NOT_COMPLETED = "NOT_COMPLETED"
    FILE_NOT_FOUND = "FILE_NOT_FOUND"
    REPO_NOT_READY = "REPO_NOT_READY"
    INTERNAL_ERROR = "INTERNAL_ERROR"
    VALIDATION_ERROR = "VALIDATION_ERROR"


class AnalyzeRequest(BaseModel):
    github_url: str = Field(..., max_length=200)


class AnalyzeResponse(BaseModel):
    id: Optional[str] = None
    repository_id: str
    status: str
    message: str


class StatusResponse(BaseModel):
    id: str
    repository_id: Optional[str] = None
    status: str
    stage: Optional[str] = None
    owner: str
    name: str
    github_url: str = Field(..., max_length=200)
    total_files: int
    indexed_files: int
    total_chunks: int
    embedded_chunks: int = 0
    error_message: Optional[str] = None
    created_at: str
    updated_at: str


class RepositoryDetailResponse(BaseModel):
    id: str
    github_url: str = Field(..., max_length=200)
    owner: str
    name: str
    description: Optional[str] = None
    default_branch: Optional[str] = None
    commit_sha: Optional[str] = None
    status: str
    total_files: int
    indexed_files: int
    total_chunks: int
    embedded_chunks: int = 0
    error_message: Optional[str] = None
    created_at: str
    updated_at: str


class FileInfo(BaseModel):
    file_path: str
    language: Optional[str] = None
    total_lines: int


class FileListResponse(BaseModel):
    repository_id: str
    files: List[FileInfo]
    total: int
    page: Optional[int] = None
    page_size: Optional[int] = None
    has_more: Optional[bool] = None


class FileContentResponse(BaseModel):
    file_path: str
    language: Optional[str] = None
    content: str
    start_line: int
    end_line: int
    total_lines: int


class HealthResponse(BaseModel):
    status: str
    version: str
