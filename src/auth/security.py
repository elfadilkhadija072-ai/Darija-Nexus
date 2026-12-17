from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from src.config.settings import get_settings

COOKIE_NAME = "access_token"
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_DAYS = 7
EXAMPLE_SECRET_KEY = "change-me-to-a-long-random-secret-key"

_ph = PasswordHasher()


def validate_production_secret() -> None:
    """Refuse to start in production if SECRET_KEY is still the example placeholder."""
    settings = get_settings()
    if settings.ENV.lower() == "production" and settings.SECRET_KEY == EXAMPLE_SECRET_KEY:
        raise RuntimeError(
            "SECRET_KEY must be changed from the example value when ENV=production."
        )


def hash_password(password: str) -> str:
    """Hash a plain-text password using Argon2."""
    return _ph.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plain-text password against an Argon2 hash."""
    try:
        return _ph.verify(password_hash, password)
    except VerifyMismatchError:
        return False


def create_access_token(user_id: int) -> str:
    """Create a signed JWT expiring in 7 days."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": now + timedelta(days=JWT_EXPIRE_DAYS),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> int | None:
    """Decode and validate a JWT, returning the user_id or None if invalid."""
    settings = get_settings()
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[JWT_ALGORITHM])
        sub = payload.get("sub")
        return int(sub) if sub is not None else None
    except (jwt.PyJWTError, ValueError, TypeError):
        return None
