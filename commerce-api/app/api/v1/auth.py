from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.deps import get_current_user
from app.core.errors import AppError
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.entities import User, UserAddress
from app.schemas.auth import (
    AddressCreateRequest,
    AddressResponse,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> TokenResponse:
    existing = db.execute(select(User).where(User.email == payload.email)).scalar_one_or_none()
    if existing is not None:
        raise AppError(
            code="EMAIL_EXISTS",
            message="An account with this email already exists.",
            status_code=status.HTTP_409_CONFLICT,
        )

    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        city=payload.city,
        diet=payload.diet,
        allergens=list(dict.fromkeys(payload.allergens)),
        favorite_cuisines=list(dict.fromkeys(payload.favorite_cuisines)),
        preferred_spice_level=payload.preferred_spice_level,
        budget_inr=payload.budget_inr,
        role="customer",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token, expires_in = create_access_token(
        subject=str(user.id),
        email=user.email,
        role=user.role,
        settings=settings,
    )
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> TokenResponse:
    user = db.execute(select(User).where(User.email == payload.email)).scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise AppError(
            code="UNAUTHORIZED",
            message="Invalid email or password.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    token, expires_in = create_access_token(
        subject=str(user.id),
        email=user.email,
        role=user.role,
        settings=settings,
    )
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse)
def get_me(user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    updates = payload.model_dump(exclude_unset=True)
    if "allergens" in updates and updates["allergens"] is not None:
        updates["allergens"] = list(dict.fromkeys(updates["allergens"]))
    if "favorite_cuisines" in updates and updates["favorite_cuisines"] is not None:
        updates["favorite_cuisines"] = list(dict.fromkeys(updates["favorite_cuisines"]))
    for key, value in updates.items():
        setattr(user, key, value)
    db.commit()
    db.refresh(user)
    return UserResponse.model_validate(user)


@router.get("/addresses", response_model=list[AddressResponse])
def list_addresses(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AddressResponse]:
    rows = (
        db.execute(
            select(UserAddress)
            .where(UserAddress.user_id == user.id)
            .order_by(UserAddress.is_default.desc(), UserAddress.created_at.desc())
        )
        .scalars()
        .all()
    )
    return [AddressResponse.model_validate(r) for r in rows]


@router.post("/addresses", response_model=AddressResponse, status_code=status.HTTP_201_CREATED)
def create_address(
    payload: AddressCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AddressResponse:
    if payload.is_default:
        db.query(UserAddress).filter(UserAddress.user_id == user.id).update(
            {UserAddress.is_default: False}
        )
    address = UserAddress(
        user_id=user.id,
        label=payload.label,
        city=payload.city,
        address_line=payload.address_line,
        lat=payload.lat,
        lng=payload.lng,
        is_default=payload.is_default,
    )
    db.add(address)
    db.commit()
    db.refresh(address)
    return AddressResponse.model_validate(address)


@router.delete("/addresses/{address_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_address(
    address_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    addr = db.get(UserAddress, address_id)
    if addr is None or addr.user_id != user.id:
        raise AppError(
            code="NOT_FOUND",
            message="Delivery address not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    was_default = addr.is_default
    db.delete(addr)
    db.flush()
    if was_default:
        replacement = (
            db.execute(
                select(UserAddress)
                .where(UserAddress.user_id == user.id)
                .order_by(UserAddress.created_at.desc())
            )
            .scalars()
            .first()
        )
        if replacement is not None:
            replacement.is_default = True
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
