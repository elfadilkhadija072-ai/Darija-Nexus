import time
from collections import defaultdict
from typing import Literal

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from src.auth.security import (
    COOKIE_NAME,
    JWT_EXPIRE_DAYS,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from src.config.settings import get_settings
from src.db.database import get_db
from src.db.models import User

router = APIRouter(prefix="/api", tags=["auth"])

# Simple in-memory rate limiter: max 5 login attempts per 60s per (ip, email)
_LOGIN_ATTEMPTS: dict[tuple[str, str], list[float]] = defaultdict(list)
_RATE_LIMIT_MAX = 5
_RATE_LIMIT_WINDOW_SEC = 60.0


def _check_login_rate_limit(ip: str, email: str) -> None:
    now = time.monotonic()
    key = (ip, email.lower())
    recent = [t for t in _LOGIN_ATTEMPTS[key] if now - t < _RATE_LIMIT_WINDOW_SEC]
    if len(recent) >= _RATE_LIMIT_MAX:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Please try again later.",
        )
    recent.append(now)
    _LOGIN_ATTEMPTS[key] = recent


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UpdateMeRequest(BaseModel):
    language: Literal["fr", "ar", "en", "darija"] | None = None
    theme: Literal["light", "dark"] | None = None


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    language: str
    theme: str


def _user_to_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        language=user.language,
        theme=user.theme,
    )


def _set_auth_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.COOKIE_SECURE,
        max_age=JWT_EXPIRE_DAYS * 24 * 60 * 60,
        path="/",
    )


def get_current_user(
    access_token: str | None = Cookie(default=None, alias=COOKIE_NAME),
    db: Session = Depends(get_db),
) -> User:
    """Dependency returning the authenticated User from the httpOnly JWT cookie."""
    if not access_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated.",
        )
    user_id = decode_access_token(access_token)
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token.",
        )
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found.",
        )
    return user


@router.post("/auth/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> UserResponse:
    normalized_email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == normalized_email).first()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        name=payload.name.strip(),
        email=normalized_email,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)
    _set_auth_cookie(response, token)
    return _user_to_response(user)


@router.post("/auth/login", response_model=UserResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> UserResponse:
    client_ip = request.client.host if request.client else "unknown"
    normalized_email = payload.email.lower().strip()
    _check_login_rate_limit(client_ip, normalized_email)

    user = db.query(User).filter(User.email == normalized_email).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user.id)
    _set_auth_cookie(response, token)
    return _user_to_response(user)


@router.post("/auth/logout")
def logout(response: Response) -> dict[str, str]:
    settings = get_settings()
    response.delete_cookie(
        key=COOKIE_NAME,
        httponly=True,
        samesite="lax",
        secure=settings.COOKIE_SECURE,
        path="/",
    )
    return {"message": "Logged out"}


@router.get("/auth/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    return _user_to_response(current_user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: UpdateMeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    if payload.language is not None:
        current_user.language = payload.language
    if payload.theme is not None:
        current_user.theme = payload.theme
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return _user_to_response(current_user)
