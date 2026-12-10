"""Health check endpoint."""

from fastapi import APIRouter

from app.core.config import settings

router = APIRouter(tags=["Health"])


@router.get("/health", summary="Service health check")
def health_check() -> dict[str, str]:
    """Verify the service is running."""
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
    }

