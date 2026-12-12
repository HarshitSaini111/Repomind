from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.rate_limit import client_ip, limiter
from app.core.database import create_tables, SessionLocal
from app.api.routes import health, repositories, chat, intelligence
from app.services import vector_service
from app.workers import indexing_worker

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # === STARTUP ===
    logger.info("Starting up RepoMind backend...")

    # Create DB tables and FTS5 virtual table
    create_tables()

    # Init vector service
    vector_service.init_vector_service()

    # Mark any interrupted repos as failed
    db = SessionLocal()
    try:
        from app.models.repository import Repository
        interrupted = (
            db.query(Repository)
            .filter(Repository.status.notin_(["completed", "failed"]))
            .all()
        )
        for repo in interrupted:
            logger.warning(f"Marking interrupted repo {repo.id} ({repo.owner}/{repo.name}) as failed")
            repo.status = "failed"
            repo.error_message = "interrupted — please resubmit"
        if interrupted:
            db.commit()
    finally:
        db.close()

    logger.info("RepoMind backend ready.")
    yield

    # === SHUTDOWN ===
    logger.info("Shutting down RepoMind backend...")
    indexing_worker.shutdown()
    logger.info("Shutdown complete.")


def create_app() -> FastAPI:
    app = FastAPI(
        title="RepoMind API",
        version="0.1.0",
        lifespan=lifespan,
    )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        # Field + reason only; never echo the submitted input back.
        problems = [
            f"{'.'.join(str(p) for p in err.get('loc', [])[1:]) or 'body'}: {err.get('msg', 'invalid')}"
            for err in exc.errors()[:5]
        ]
        return JSONResponse(
            status_code=422,
            content={"detail": {"code": "VALIDATION_ERROR", "message": "; ".join(problems) or "Invalid request"}},
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception):
        # Full traceback goes to the server log only; the client gets a generic message.
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content={"detail": {"code": "INTERNAL_ERROR", "message": "Something went wrong. Please try again."}},
        )

    @app.middleware("http")
    async def rate_limit_and_headers(request: Request, call_next):
        retry_after = limiter.check(request)
        if retry_after is not None:
            logger.warning("Rate limit hit by %s on %s", client_ip(request), request.url.path)
            return JSONResponse(
                status_code=429,
                content={"detail": {"code": "RATE_LIMITED", "message": "Too many requests. Please slow down."}},
                headers={"Retry-After": str(retry_after)},
            )
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        return response

    # CORS: only the configured frontend origin(s). No cookies are used, so credentials are
    # not allowed, and only the methods/headers the SPA sends are listed.
    allowed_origins = [
        origin.strip().rstrip("/")
        for origin in settings.FRONTEND_ORIGIN.split(",")
        if origin.strip() and origin.strip() != "*"
    ]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins or ["http://localhost:5173"],
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["Content-Type", "X-Client-Id"],
    )

    # Routers
    app.include_router(health.router, prefix="/api")
    app.include_router(repositories.router, prefix="/api")
    app.include_router(intelligence.router, prefix="/api")
    app.include_router(chat.router, prefix="/api")

    # Optionally serve built frontend SPA in single-container production deployments
    serve_frontend = os.getenv("SERVE_FRONTEND", "").lower() in ("1", "true", "yes")
    dist_dir = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
    if serve_frontend and dist_dir.is_dir():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        async def serve_spa(full_path: str):
            candidate = (dist_dir / full_path).resolve()
            if full_path and candidate.is_file() and str(candidate).startswith(str(dist_dir.resolve())):
                return FileResponse(str(candidate))
            return FileResponse(str(dist_dir / "index.html"))

    return app


app = create_app()
