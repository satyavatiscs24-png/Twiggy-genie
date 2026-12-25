"""Test-token endpoint required by automated Round 2 evaluation harnesses."""

from __future__ import annotations

import secrets
import uuid
from datetime import timedelta

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.security import create_access_token, hash_password
from app.db.session import get_db
from app.models.entities import User, UserAddress

router = APIRouter(tags=["test-harness"])

_CITY_COORDS: dict[str, tuple[float, float]] = {
    "bengaluru": (12.9716, 77.5946),
    "bangalore": (12.9716, 77.5946),
    "mumbai": (19.0760, 72.8777),
    "delhi": (28.6139, 77.2090),
    "hyderabad": (17.3850, 78.4867),
    "chennai": (13.0827, 80.2707),
    "pune": (18.5204, 73.8567),
}

_CANONICAL_CITIES: dict[str, str] = {
    "bengaluru": "Bengaluru",
    "bangalore": "Bengaluru",
    "mumbai": "Mumbai",
    "delhi": "Delhi",
    "hyderabad": "Hyderabad",
    "chennai": "Chennai",
    "pune": "Pune",
}


class TestTokenRequest(BaseModel):
    diet: str | None = Field(default="veg")
    allergens: list[str] = Field(default_factory=list)
    city: str | None = Field(default="Bengaluru")
    budget: int | None = Field(default=None, gt=0)
    budget_inr: int | None = Field(default=None, gt=0)


class TestTokenResponse(BaseModel):
    token: str
    access_token: str
    token_type: str = "bearer"
    user_id: str
    email: str
    diet: str
    allergens: list[str]
    city: str
    budget_inr: int | None = None


def _normalize_diet(raw: str | None) -> str:
    val = (raw or "veg").strip().lower()
    if val in {"eggetarian", "egg", "ovo"}:
        return "egg"
    if val in {"nonveg", "non-veg", "non_veg", "non vegetarian"}:
        return "nonveg"
    if val in {"jain", "jain-friendly"}:
        return "jain"
    return "veg"


def _issue_test_token(
    payload: TestTokenRequest,
    db: Session,
    settings: Settings,
) -> TestTokenResponse:
    diet = _normalize_diet(payload.diet)
    allergens = sorted({a.strip().lower() for a in (payload.allergens or []) if a.strip()})
    city_raw = (payload.city or "Bengaluru").strip().lower()
    city = _CANONICAL_CITIES.get(city_raw, (payload.city or "Bengaluru").strip())
    lat, lng = _CITY_COORDS.get(city_raw, (12.9716, 77.5946))
    budget = payload.budget if payload.budget is not None else payload.budget_inr

    email = f"eval_{uuid.uuid4().hex[:12]}@test.twiggygenie.local"
    random_pw = secrets.token_urlsafe(18)

    user = User(
        email=email,
        password_hash=hash_password(random_pw),
        full_name="Automated Eval User",
        city=city,
        diet=diet,
        allergens=allergens,
        favorite_cuisines=[],
        budget_inr=budget,
    )
    db.add(user)
    db.flush()

    # Pre-seed a realistic street address for automated MCP evaluation flows.
    # Real user sign-ups via /api/v1/auth/register still start empty and must add an address.
    addr = UserAddress(
        user_id=user.id,
        label="Eval Home",
        city=city,
        address_line=f"Flat 101, Eval Residency, Central Road, {city}",
        lat=lat,
        lng=lng,
        is_default=True,
    )
    db.add(addr)
    db.commit()
    db.refresh(user)

    token, _expires_in = create_access_token(
        subject=str(user.id),
        email=user.email,
        role=user.role,
        settings=settings,
        expires_delta=timedelta(minutes=max(settings.jwt_access_token_expire_minutes, 60)),
    )
    return TestTokenResponse(
        token=token,
        access_token=token,
        user_id=str(user.id),
        email=user.email,
        diet=diet,
        allergens=allergens,
        city=city,
        budget_inr=budget,
    )


@router.post("/test/token", response_model=TestTokenResponse, status_code=status.HTTP_201_CREATED)
def create_test_token_root(
    payload: TestTokenRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> TestTokenResponse:
    """Create a fresh isolated test user profile and return a Bearer JWT for MCP tests."""
    return _issue_test_token(payload, db, settings)


@router.post(
    "/api/v1/test/token",
    response_model=TestTokenResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_test_token_v1(
    payload: TestTokenRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> TestTokenResponse:
    """Versioned alias of /test/token for automated evaluation harnesses."""
    return _issue_test_token(payload, db, settings)
