"""Local email/password + Google OAuth2 authentication and session management."""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
from uuid import uuid4

import requests

from config import STORAGE_DIR
from db.database import database

SESSION_COOKIE_NAME = "traintrace_session"
SESSION_TTL_DAYS = 7
OAUTH_STATE_TTL_SEC = 600

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"


def is_auth_enabled() -> bool:
    return os.getenv("TRAINTRACE_AUTH_ENABLED", "1") != "0"


def _auth_secret() -> bytes:
    env_secret = os.getenv("TRAINTRACE_AUTH_SECRET", "").strip()
    if env_secret:
        return env_secret.encode("utf-8")
    secret_file = STORAGE_DIR / "auth.secret"
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    if secret_file.is_file():
        return secret_file.read_bytes().strip()
    generated = secrets.token_hex(32)
    secret_file.write_text(generated, encoding="utf-8")
    return generated.encode("utf-8")


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(
        password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32
    )
    return f"scrypt${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str | None) -> bool:
    if not stored or not stored.startswith("scrypt$"):
        return False
    parts = stored.split("$")
    if len(parts) != 3:
        return False
    _, salt_hex, dk_hex = parts
    try:
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(dk_hex)
    except ValueError:
        return False
    actual = hashlib.scrypt(
        password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=len(expected)
    )
    return hmac.compare_digest(actual, expected)


def _public_user(row) -> dict:
    keys = row.keys()
    return {
        "id": row["id"],
        "email": row["email"],
        "name": row["name"],
        "role": row["role"] if "role" in keys else "",
        "bio": row["bio"] if "bio" in keys else "",
        "avatar_url": row["avatar_url"],
        "provider": row["provider"],
        "created_at": row["created_at"],
    }


def update_user_profile(user_id: str, name: str, role: str, bio: str) -> dict:
    clean_name = name.strip()
    clean_role = role.strip()[:80]
    clean_bio = bio.strip()[:400]
    with database() as c:
        c.execute(
            "UPDATE users SET name=COALESCE(NULLIF(?,''),name), role=?, bio=? WHERE id=?",
            (clean_name, clean_role, clean_bio, user_id),
        )
        row = c.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
    if not row:
        raise ValueError("User not found.")
    return _public_user(row)


def register_user(email: str, password: str, name: str) -> dict:
    normalized = email.strip().lower()
    clean_name = name.strip() or normalized.split("@", 1)[0]
    if not normalized or "@" not in normalized:
        raise ValueError("Enter a valid email address.")
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    user_id = f"usr_{uuid4().hex[:16]}"
    pw_hash = hash_password(password)
    with database() as c:
        if c.execute(
            "SELECT 1 FROM users WHERE email=?", (normalized,)
        ).fetchone():
            raise ValueError("An account with this email already exists.")
        c.execute(
            "INSERT INTO users(id,email,name,password_hash,provider) VALUES(?,?,?,?,?)",
            (user_id, normalized, clean_name, pw_hash, "local"),
        )
        row = c.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
    return _public_user(row)


def authenticate_user(email: str, password: str) -> dict | None:
    normalized = email.strip().lower()
    if not normalized or not password:
        return None
    with database() as c:
        row = c.execute(
            "SELECT * FROM users WHERE email=?", (normalized,)
        ).fetchone()
    if not row or not verify_password(password, row["password_hash"]):
        return None
    return _public_user(row)


def upsert_google_user(
    google_sub: str, email: str, name: str, avatar_url: str | None = None
) -> dict:
    normalized = email.strip().lower()
    clean_name = (name or "").strip() or normalized.split("@", 1)[0]
    with database() as c:
        row = c.execute(
            "SELECT * FROM users WHERE google_sub=? OR email=?",
            (google_sub, normalized),
        ).fetchone()
        if row:
            c.execute(
                "UPDATE users SET google_sub=?, name=COALESCE(NULLIF(?,''),name), "
                "avatar_url=COALESCE(?,avatar_url), "
                "provider=CASE WHEN provider='local' THEN 'local+google' ELSE 'google' END "
                "WHERE id=?",
                (google_sub, clean_name, avatar_url, row["id"]),
            )
            updated = c.execute(
                "SELECT * FROM users WHERE id=?", (row["id"],)
            ).fetchone()
            return _public_user(updated)
        user_id = f"usr_{uuid4().hex[:16]}"
        c.execute(
            "INSERT INTO users(id,email,name,google_sub,avatar_url,provider) VALUES(?,?,?,?,?,?)",
            (user_id, normalized, clean_name, google_sub, avatar_url, "google"),
        )
        created = c.execute(
            "SELECT * FROM users WHERE id=?", (user_id,)
        ).fetchone()
    return _public_user(created)


def create_session(user_id: str) -> str:
    token = secrets.token_urlsafe(32)
    expires = (
        datetime.now(timezone.utc) + timedelta(days=SESSION_TTL_DAYS)
    ).isoformat()
    with database() as c:
        c.execute(
            "INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)",
            (_hash_token(token), user_id, expires),
        )
    return token


def get_user_by_session(token: str | None) -> dict | None:
    if not token:
        return None
    token_hash = _hash_token(token)
    now_iso = datetime.now(timezone.utc).isoformat()
    with database() as c:
        row = c.execute(
            "SELECT u.*, s.expires_at FROM sessions s "
            "JOIN users u ON u.id = s.user_id "
            "WHERE s.token_hash=?",
            (token_hash,),
        ).fetchone()
        if not row:
            return None
        if row["expires_at"] <= now_iso:
            c.execute("DELETE FROM sessions WHERE token_hash=?", (token_hash,))
            return None
        return _public_user(row)


def revoke_session(token: str | None) -> None:
    if not token:
        return
    with database() as c:
        c.execute("DELETE FROM sessions WHERE token_hash=?", (_hash_token(token),))


def google_oauth_config() -> dict:
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    client_secret = os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
    redirect_uri = (
        os.getenv("GOOGLE_REDIRECT_URI", "").strip()
        or "http://localhost:3000/api/v1/auth/google/callback"
    )
    return {
        "configured": bool(client_id and client_secret),
        "client_id": client_id,
        "client_secret": client_secret,
        "redirect_uri": redirect_uri,
    }


def build_oauth_state(next_path: str = "/dashboard/investigations") -> str:
    safe_next = next_path if next_path.startswith("/") else "/dashboard/investigations"
    ts = str(int(time.time()))
    nonce = secrets.token_hex(8)
    payload = f"{ts}.{nonce}.{safe_next}"
    sig = hmac.new(_auth_secret(), payload.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{sig}.{payload}"


def verify_oauth_state(state: str | None) -> str | None:
    if not state or "." not in state:
        return None
    parts = state.split(".", 3)
    if len(parts) != 4:
        return None
    sig, ts_str, nonce, next_path = parts
    payload = f"{ts_str}.{nonce}.{next_path}"
    expected = hmac.new(
        _auth_secret(), payload.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        ts = int(ts_str)
    except ValueError:
        return None
    if abs(int(time.time()) - ts) > OAUTH_STATE_TTL_SEC:
        return None
    return next_path if next_path.startswith("/") else "/dashboard/investigations"


def build_google_authorize_url(next_path: str = "/dashboard/investigations") -> str:
    cfg = google_oauth_config()
    if not cfg["configured"]:
        raise ValueError(
            "Google OAuth is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env."
        )
    params = {
        "client_id": cfg["client_id"],
        "redirect_uri": cfg["redirect_uri"],
        "response_type": "code",
        "scope": "openid email profile",
        "access_type": "online",
        "prompt": "select_account",
        "state": build_oauth_state(next_path),
    }
    return f"{GOOGLE_AUTH_URL}?{urlencode(params)}"


def exchange_google_code(code: str) -> dict:
    cfg = google_oauth_config()
    if not cfg["configured"]:
        raise ValueError("Google OAuth is not configured.")
    token_resp = requests.post(
        GOOGLE_TOKEN_URL,
        data={
            "code": code,
            "client_id": cfg["client_id"],
            "client_secret": cfg["client_secret"],
            "redirect_uri": cfg["redirect_uri"],
            "grant_type": "authorization_code",
        },
        timeout=15,
    )
    if not token_resp.ok:
        raise ValueError(f"Google token exchange failed ({token_resp.status_code}).")
    access_token = token_resp.json().get("access_token")
    if not access_token:
        raise ValueError("Google token response did not include an access token.")
    user_resp = requests.get(
        GOOGLE_USERINFO_URL,
        headers={"Authorization": f"Bearer {access_token}"},
        timeout=15,
    )
    if not user_resp.ok:
        raise ValueError("Failed to fetch Google user profile.")
    profile = user_resp.json()
    sub = profile.get("sub")
    email = profile.get("email")
    if not sub or not email:
        raise ValueError("Google profile is missing required email or subject ID.")
    return upsert_google_user(
        google_sub=sub,
        email=email,
        name=profile.get("name") or email.split("@", 1)[0],
        avatar_url=profile.get("picture"),
    )

