from datetime import UTC, datetime
from uuid import UUID

from fastapi import Depends, Header, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.security import decode_access_token, verify_service_token_value
from app.db.session import get_db
from app.models.entities import User

bearer_scheme = HTTPBearer(auto_error=False)


def _get_or_401(db: Session, token: str, settings: Settings) -> User:
    try:
        payload = decode_access_token(token, settings)
    except jwt.PyJWTError as exc:
        raise AppError(
            code="UNAUTHORIZED",
            message="Invalid or expired access token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    sub = payload.get("sub")
    if not sub:
        raise AppError(
            code="UNAUTHORIZED",
            message="Access token missing subject.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    try:
        sub_uuid = UUID(str(sub))
    except ValueError as exc:
        raise AppError(
            code="UNAUTHORIZED",
            message="Access token subject is invalid.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    user = db.get(User, sub_uuid)
    if user is None:
        # Support optional Supabase Auth linked users
        user = db.query(User).filter(User.supabase_user_id == sub_uuid).first()
    if user is None:
        raise AppError(
            code="UNAUTHORIZED",
            message="Authenticated user account not found.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    return user


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> User:
    if credentials is None or not credentials.credentials:
        raise AppError(
            code="UNAUTHORIZED",
            message="Authentication credentials were not provided.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    return _get_or_401(db, credentials.credentials, settings)


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> User | None:
    if credentials is None or not credentials.credentials:
        return None
    return _get_or_401(db, credentials.credentials, settings)


def verify_mcp_service_token_if_present(
    x_service_token: str | None = Header(default=None, alias="X-Service-Token"),
    settings: Settings = Depends(get_settings),
) -> bool:
    """Validate X-Service-Token when MCP calls Commerce API.

    Returns True if a valid service token was supplied, False if no header was sent.
    Raises 401 if a header was supplied but invalid.
    """
    if x_service_token is None:
        return False
    expected = settings.mcp_service_token.get_secret_value()
    if not expected or not verify_service_token_value(x_service_token, expected):
        raise AppError(
            code="UNAUTHORIZED",
            message="Invalid service token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    return True


def utcnow() -> datetime:
    return datetime.now(UTC)
