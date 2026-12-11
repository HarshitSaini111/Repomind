from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.intelligence import (
    ApiDiscoveryResponse,
    DependenciesResponse,
    DocumentationGenerateRequest,
    DocumentationGenerateResponse,
    FileInspectionResponse,
    InvestigateRequest,
    InvestigateResponse,
    OverviewResponse,
    RepoSymbolsResponse,
)
from app.services import (
    api_discovery_service,
    dependency_service,
    documentation_service,
    file_explorer_service,
    investigation_service,
    overview_service,
    symbol_service,
)

router = APIRouter()


@router.get("/repositories/{repository_id}/overview", response_model=OverviewResponse)
def get_repository_overview(
    repository_id: str,
    refresh: bool = False,
    db: Session = Depends(get_db),
) -> OverviewResponse:
    return overview_service.get_overview(db, repository_id, refresh=refresh)


@router.get("/repositories/{repository_id}/files/inspect", response_model=FileInspectionResponse)
def inspect_repository_file(
    repository_id: str,
    path: Optional[str] = None,
    file_path: Optional[str] = None,
    db: Session = Depends(get_db),
) -> FileInspectionResponse:
    target = path or file_path
    if not target:
        raise HTTPException(
            status_code=422,
            detail={"code": "missing_path", "message": "path or file_path query parameter is required"},
        )
    return file_explorer_service.inspect_file(db, repository_id, target)


@router.get("/repositories/{repository_id}/symbols", response_model=RepoSymbolsResponse)
def list_repository_symbols(
    repository_id: str,
    path: Optional[str] = None,
    q: Optional[str] = None,
    kind: Optional[str] = None,
    db: Session = Depends(get_db),
) -> RepoSymbolsResponse:
    return symbol_service.get_repository_symbols(
        db, repository_id, file_path=path, query=q, kind=kind
    )


@router.post("/repositories/{repository_id}/investigate", response_model=InvestigateResponse)
def investigate_repository(
    repository_id: str,
    request: InvestigateRequest,
    db: Session = Depends(get_db),
) -> InvestigateResponse:
    return investigation_service.investigate(
        db=db,
        repository_id=repository_id,
        question=request.question,
        focus_file=request.focus_file,
    )


@router.get("/repositories/{repository_id}/api-routes", response_model=ApiDiscoveryResponse)
def discover_repository_api_routes(
    repository_id: str,
    method: Optional[str] = None,
    q: Optional[str] = None,
    db: Session = Depends(get_db),
) -> ApiDiscoveryResponse:
    return api_discovery_service.discover_api_routes(
        db, repository_id, method=method, query=q
    )


@router.get("/repositories/{repository_id}/dependencies", response_model=DependenciesResponse)
def get_repository_dependencies(
    repository_id: str,
    q: Optional[str] = None,
    dep_type: Optional[str] = None,
    db: Session = Depends(get_db),
) -> DependenciesResponse:
    return dependency_service.analyze_dependencies(
        db, repository_id, query=q, dep_type=dep_type
    )


@router.post(
    "/repositories/{repository_id}/documentation/generate",
    response_model=DocumentationGenerateResponse,
)
def generate_repository_documentation(
    repository_id: str,
    request: DocumentationGenerateRequest,
    db: Session = Depends(get_db),
) -> DocumentationGenerateResponse:
    return documentation_service.generate_documentation(
        db=db,
        repository_id=repository_id,
        doc_type=request.doc_type,
        refresh=request.refresh,
    )
