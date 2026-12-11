from __future__ import annotations

from fastapi import APIRouter
from app.schemas.repository import HealthResponse

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    return HealthResponse(status="ok", version="0.1.0")
