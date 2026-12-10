"""FastAPI application entrypoint for the Universal Autonomous NPC Intelligence Engine."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes.health import router as health_router
from app.api.routes.npcs import router as npcs_router
from app.core.config import settings
from app.db.session import init_db
from app.repositories import (
    NPCAlreadyExistsError,
    NPCConflictError,
    NPCNotFoundError,
)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Initialize database schema on startup."""
    init_db()
    yield


def create_app(*, initialize_db: bool = True) -> FastAPI:
    """Construct and configure the FastAPI application instance."""
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Foundation NPC Character Data Model and REST API for the "
            "Universal Autonomous NPC Intelligence Engine."
        ),
        lifespan=lifespan if initialize_db else None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(NPCNotFoundError)
    async def handle_not_found(_request: Request, exc: NPCNotFoundError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content={"detail": str(exc)},
        )

    @app.exception_handler(NPCAlreadyExistsError)
    async def handle_already_exists(_request: Request, exc: NPCAlreadyExistsError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={"detail": str(exc)},
        )

    @app.exception_handler(NPCConflictError)
    async def handle_conflict(_request: Request, exc: NPCConflictError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={"detail": str(exc)},
        )

    app.include_router(health_router)
    app.include_router(npcs_router)
    return app


app = create_app()

