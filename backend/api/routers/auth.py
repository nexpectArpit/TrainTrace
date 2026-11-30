"""Authentication endpoints: local email/password + Google OAuth2."""

from __future__ import annotations

import os
import hmac
import json
from urllib.parse import urlencode

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

from services.auth_service import (
    SESSION_COOKIE_NAME,
    SESSION_TTL_DAYS,
    authenticate_user,
    build_google_authorize_url,
    create_session,
    exchange_google_code,
    get_user_by_session,
    google_oauth_config,
    is_auth_enabled,
    register_user,
    revoke_session,
    update_user_profile,
    verify_oauth_state,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    name: str = Field("", max_length=120)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)


class ProfileUpdateRequest(BaseModel):
    name: str = Field("", max_length=120)
    role: str = Field("", max_length=80)
    bio: str = Field("", max_length=400)


def _set_session_cookie(response: Response, token: str) -> None:
    secure_cookie = os.getenv("TRAINTRACE_COOKIE_SECURE", "0") == "1"
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        max_age=SESSION_TTL_DAYS * 86400,
        httponly=True,
        samesite="lax",
        secure=secure_cookie,
        path="/",
    )


def _frontend_origin() -> str:
    return os.getenv("TRAINTRACE_FRONTEND_URL", "").strip().rstrip("/")


def require_auth(request: Request) -> dict:
    if not is_auth_enabled():
        return {
            "id": "local",
            "email": "local@traintrace.local",
            "name": "Local User",
            "avatar_url": None,
            "provider": "local",
        }
    token = request.cookies.get(SESSION_COOKIE_NAME)
    user = get_user_by_session(token)
    if not user:
        if _valid_runner_callback(request):
            return {"id": "kaggle-runner", "provider": "runner"}
        raise HTTPException(401, "Authentication required")
    return user


def _valid_runner_callback(request: Request) -> bool:
    """Authenticate only the two server-to-server Kaggle telemetry callbacks."""
    if request.method != "POST" or not request.url.path.endswith(
        ("/telemetry", "/epoch-telemetry")
    ):
        return False
    supplied = request.headers.get("X-TrainTrace-Callback-Token", "")
    if not supplied:
        return False
    run_id = request.url.path.rstrip("/").split("/")[-2]
    from db.database import database

    with database() as conn:
        row = conn.execute("SELECT payload,status,kind FROM jobs WHERE id=?", (run_id,)).fetchone()
    if not row or row["status"] != "RUNNING" or row["kind"] != "kaggle_train":
        return False
    try:
        payload = json.loads(row["payload"])
    except (TypeError, ValueError):
        return False
    expected = payload.get("_callback_token") if isinstance(payload, dict) else None
    return bool(expected and hmac.compare_digest(str(expected), supplied))


@router.get("/status")
def auth_status():
    return {
        "auth_enabled": is_auth_enabled(),
        "google_configured": google_oauth_config()["configured"],
    }


@router.get("/me")
def me_endpoint(request: Request):
    user = require_auth(request)
    return {"user": user}


@router.patch("/profile")
def update_profile_endpoint(payload: ProfileUpdateRequest, request: Request):
    user = require_auth(request)
    if user["id"] == "local":
        return {
            "user": {
                **user,
                "name": payload.name or user["name"],
                "role": payload.role,
                "bio": payload.bio,
            }
        }
    updated = update_user_profile(user["id"], payload.name, payload.role, payload.bio)
    return {"user": updated}


@router.post("/register", status_code=201)
def register_endpoint(payload: RegisterRequest, response: Response):
    try:
        user = register_user(payload.email, payload.password, payload.name)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    token = create_session(user["id"])
    _set_session_cookie(response, token)
    return {"user": user}


@router.post("/login")
def login_endpoint(payload: LoginRequest, response: Response):
    user = authenticate_user(payload.email, payload.password)
    if not user:
        raise HTTPException(401, "Invalid email or password.")
    token = create_session(user["id"])
    _set_session_cookie(response, token)
    return {"user": user}


@router.post("/logout")
def logout_endpoint(request: Request, response: Response):
    revoke_session(request.cookies.get(SESSION_COOKIE_NAME))
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/")
    return {"ok": True}


@router.get("/google/start")
def google_start_endpoint(next: str = Query("/dashboard/investigations")):
    try:
        url = build_google_authorize_url(next)
    except ValueError as exc:
        raise HTTPException(503, str(exc)) from exc
    return RedirectResponse(url=url, status_code=302)


@router.get("/google/callback")
def google_callback_endpoint(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
):
    origin = _frontend_origin()
    if error:
        qs = urlencode({"auth_error": f"Google sign-in cancelled ({error})."})
        return RedirectResponse(f"{origin}/dashboard/login?{qs}", status_code=302)
    next_path = verify_oauth_state(state)
    if not code or not next_path:
        qs = urlencode({"auth_error": "Invalid or expired Google OAuth state."})
        return RedirectResponse(f"{origin}/dashboard/login?{qs}", status_code=302)
    try:
        user = exchange_google_code(code)
    except ValueError as exc:
        qs = urlencode({"auth_error": str(exc)})
        return RedirectResponse(f"{origin}/dashboard/login?{qs}", status_code=302)
    token = create_session(user["id"])
    redirect = RedirectResponse(f"{origin}{next_path}", status_code=302)
    _set_session_cookie(redirect, token)
    return redirect
