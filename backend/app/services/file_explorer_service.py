from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.code_chunk import CodeChunk
from app.models.repository_file import RepositoryFile
from app.schemas.intelligence import ChunkSummary, FileInspectionResponse
from app.services import symbol_service
from app.services.repository_service import require_completed_repo


def inspect_file(
    db: Session,
    repository_id: str,
    file_path: str,
) -> FileInspectionResponse:
    """Return full read-only source inspection for a single indexed file."""
    require_completed_repo(db, repository_id)

    clean_path = (file_path or "").strip()
    if not clean_path or ".." in clean_path.split("/") or clean_path.startswith("/"):
        raise HTTPException(
            status_code=400,
            detail={"code": "INVALID_URL", "message": "Invalid file path"},
        )

    file_obj = (
        db.query(RepositoryFile)
        .filter(
            RepositoryFile.repository_id == repository_id,
            RepositoryFile.file_path == clean_path,
        )
        .first()
    )
    if file_obj is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "FILE_NOT_FOUND", "message": f"File not found: {clean_path}"},
        )

    all_paths = {
        row[0]
        for row in db.query(RepositoryFile.file_path)
        .filter(RepositoryFile.repository_id == repository_id)
        .all()
    }

    content = file_obj.content or ""
    parsed = symbol_service.extract_file_symbols(
        file_path=file_obj.file_path,
        language=file_obj.language,
        content=content,
        all_paths=all_paths,
    )

    chunks_rows = (
        db.query(CodeChunk)
        .filter(
            CodeChunk.repository_id == repository_id,
            CodeChunk.file_path == file_obj.file_path,
        )
        .order_by(CodeChunk.start_line.asc())
        .all()
    )
    chunks = [
        ChunkSummary(
            chunk_id=c.id,
            start_line=c.start_line,
            end_line=c.end_line,
            preview=(c.content[:140] + "...") if len(c.content) > 140 else c.content,
        )
        for c in chunks_rows
    ]

    total_lines = file_obj.total_lines or len(content.splitlines())
    size_bytes = len(content.encode("utf-8", errors="replace"))

    return FileInspectionResponse(
        repository_id=repository_id,
        file_path=file_obj.file_path,
        language=file_obj.language,
        content=content,
        total_lines=total_lines,
        size_bytes=size_bytes,
        symbols=parsed.symbols,
        imports=parsed.imports,
        exports=parsed.exports,
        chunks=chunks,
        parsing_supported=parsed.parsing_supported,
        read_only=True,
    )
