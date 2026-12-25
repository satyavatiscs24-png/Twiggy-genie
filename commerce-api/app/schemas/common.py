from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class StrictModel(BaseModel):
    """Base model forbidding unexpected extra request fields."""

    model_config = ConfigDict(extra="forbid")


class CheckResult(BaseModel):
    status: Literal["ok", "degraded", "error"]
    latency_ms: float | None = None
    message: str | None = None
    details: dict[str, object] | None = None


class HealthResponse(BaseModel):
    service: str
    status: Literal["ok", "degraded", "error"]
    version: str
    environment: str
    timestamp: datetime
    uptime_seconds: float
    checks: dict[str, CheckResult] = {}
