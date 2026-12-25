import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from pwdlib import PasswordHash

from app.core.config import Settings

_password_hasher = PasswordHash.recommended()


def hash_password(password: str) -> str:
    """Hash password with Argon2 via pwdlib."""
    return _password_hasher.hash(password)


def verify_password(plain_password: str, hashed_password: str | None) -> bool:
    """Verify password against stored Argon2 hash."""
    if not hashed_password:
        return False
    return _password_hasher.verify(plain_password, hashed_password)


def create_access_token(
    *,
    subject: str,
    email: str,
    role: str,
    settings: Settings,
    expires_delta: timedelta | None = None,
) -> tuple[str, int]:
    """Create signed JWT access token and return (token, expires_in_seconds)."""
    now = datetime.now(UTC)
    delta = expires_delta or timedelta(minutes=settings.jwt_access_token_expire_minutes)
    exp = now + delta
    payload: dict[str, Any] = {
        "sub": subject,
        "email": email,
        "role": role,
        "iss": "twiggy-genie-commerce-api",
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
        "type": "access",
    }
    token = jwt.encode(
        payload,
        settings.jwt_secret_key.get_secret_value(),
        algorithm=settings.jwt_algorithm,
    )
    return token, int(delta.total_seconds())


def decode_access_token(token: str, settings: Settings) -> dict[str, Any]:
    """Verify JWT using local secret or optional Supabase JWT secret."""
    try:
        return jwt.decode(
            token,
            settings.jwt_secret_key.get_secret_value(),
            algorithms=[settings.jwt_algorithm],
            options={"require": ["sub", "exp"]},
        )
    except jwt.PyJWTError:
        supabase_secret = settings.supabase_jwt_secret.get_secret_value().strip()
        if supabase_secret and "REPLACE_WITH" not in supabase_secret.upper():
            return jwt.decode(
                token,
                supabase_secret,
                algorithms=["HS256"],
                options={"require": ["sub", "exp"], "verify_aud": False},
            )
        raise


def generate_confirmation_token() -> str:
    """Generate a high-entropy opaque order confirmation token."""
    return f"tgc_{secrets.token_urlsafe(32)}"


def hash_confirmation_token(raw_token: str) -> str:
    """Hash confirmation tokens using SHA-256 before persistence."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def verify_service_token_value(provided: str | None, expected: str) -> bool:
    """Constant-time check for service-to-service MCP tokens."""
    if not provided or not expected:
        return False
    return hmac.compare_digest(provided.encode("utf-8"), expected.encode("utf-8"))
