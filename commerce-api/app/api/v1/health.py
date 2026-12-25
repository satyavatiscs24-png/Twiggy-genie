import time
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import func, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models.entities import Dish, Restaurant
from app.schemas.common import CheckResult, HealthResponse

router = APIRouter(tags=["health"])

_PROCESS_START = time.monotonic()


def _base_payload(
    *,
    settings: Settings,
    overall_status: str,
    checks: dict[str, CheckResult],
) -> HealthResponse:
    return HealthResponse(
        service="commerce-api",
        status=overall_status,  # type: ignore[arg-type]
        version=settings.app_version,
        environment=settings.app_env,
        timestamp=datetime.now(UTC),
        uptime_seconds=round(time.monotonic() - _PROCESS_START, 2),
        checks=checks,
    )


@router.get("/health/live", response_model=HealthResponse)
def health_live(
    response: Response,
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    """Process liveness probe — never hits database or external APIs."""
    response.headers["Cache-Control"] = "no-store, max-age=0"
    return _base_payload(settings=settings, overall_status="ok", checks={})


@router.get("/health/ready", response_model=HealthResponse)
def health_ready(
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    """Readiness probe verifying database, dataset seed status, and AI config."""
    response.headers["Cache-Control"] = "no-store, max-age=0"
    checks: dict[str, CheckResult] = {}
    overall = "ok"

    # 1. Database connectivity check (required)
    t0 = time.perf_counter()
    try:
        db.execute(text("SELECT 1"))
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        checks["database"] = CheckResult(status="ok", latency_ms=latency_ms)
    except SQLAlchemyError:
        overall = "error"
        checks["database"] = CheckResult(
            status="error",
            message="Database connectivity check failed.",
        )

    # 2. Dataset seed status (informational / degraded when empty)
    if checks["database"].status == "ok":
        try:
            rest_count = db.execute(select(func.count(Restaurant.id))).scalar_one()
            dish_count = db.execute(select(func.count(Dish.id))).scalar_one()
            if rest_count == 0 or dish_count == 0:
                if overall == "ok":
                    overall = "degraded"
                checks["dataset"] = CheckResult(
                    status="degraded",
                    message="Dataset not seeded yet.",
                    details={
                        "restaurants_loaded": rest_count,
                        "dishes_loaded": dish_count,
                    },
                )
            else:
                checks["dataset"] = CheckResult(
                    status="ok",
                    details={
                        "restaurants_loaded": rest_count,
                        "dishes_loaded": dish_count,
                    },
                )
        except SQLAlchemyError:
            if overall == "ok":
                overall = "degraded"
            checks["dataset"] = CheckResult(
                status="degraded",
                message="Dataset tables unavailable (run migrations).",
            )

    # 3. AI provider config status (never returns keys or prefixes)
    checks["ai_provider"] = CheckResult(
        status="ok" if settings.active_ai_key_configured else "degraded",
        details={
            "provider": settings.ai_provider,
            "model": settings.active_ai_model,
            "api_key_configured": settings.active_ai_key_configured,
        },
    )
    if not settings.active_ai_key_configured and overall == "ok":
        overall = "degraded"

    if overall == "error":
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return _base_payload(settings=settings, overall_status=overall, checks=checks)


@router.get("/health", response_model=HealthResponse)
def health_alias(
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    """Alias for /health/ready."""
    return health_ready(response=response, db=db, settings=settings)
