"""
Internal Service-to-Service Authentication (Express -> FastAPI)

Every request to `/internal/*` (except optional basic liveness if configured,
though here we protect `/internal/health` too!) must present a short-lived
HS256 JWT signed by Express using a SEPARATE `AI_SERVICE_JWT_SECRET`.

Claims verified:
  - Signature using HS256 (prevents algorithm confusion)
  - `iss` (issuer) == banksafe-ai-backend
  - `aud` (audience) == banksafe-ai-service
  - `iat` and `exp` (short lifetime <= max_token_age_seconds)
  - `jti` (unique token ID checked against an in-memory replay cache)
  - `scope` (must include the required operation scope)
  - `method` and `path` (request target binding)
  - `body_hash` (SHA-256 hex digest of raw request body for non-GET calls)

Note: The in-memory replay cache works cleanly for a single private worker.
For multi-worker deployments, move the seen `jti` store to Redis or MongoDB
via the Express control plane.
"""

import hashlib
import hmac
import threading
import time
from typing import Callable

import jwt
from fastapi import HTTPException, Request, status

from config import get_settings

# Simple thread-safe replay cache: { jti: exp_timestamp }
_seen_jti_lock = threading.Lock()
_seen_jti_cache: dict[str, float] = {}


def reset_replay_cache() -> None:
    """Clear the replay cache (used by automated tests)."""
    with _seen_jti_lock:
        _seen_jti_cache.clear()


def _prune_and_register_jti(jti: str, exp: float) -> bool:
    """Return True if jti is fresh and registered; False if replayed."""
    now = time.time()
    with _seen_jti_lock:
        expired = [key for key, expiry in _seen_jti_cache.items() if expiry <= now]
        for key in expired:
            del _seen_jti_cache[key]

        if jti in _seen_jti_cache:
            return False

        _seen_jti_cache[jti] = exp
        return True


def _sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def require_service_scope(required_scope: str) -> Callable:
    """FastAPI dependency enforcing signed internal service authentication."""

    async def dependency(request: Request) -> dict:
        settings = get_settings()

        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing or invalid internal service token.",
            )

        token = auth_header.removeprefix("Bearer ").strip()
        if not token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing internal service token.",
            )

        try:
            payload = jwt.decode(
                token,
                settings.service_jwt_secret,
                algorithms=["HS256"],
                issuer=settings.service_jwt_issuer,
                audience=settings.service_jwt_audience,
                options={"require": ["exp", "iat", "iss", "aud", "jti", "scope"]},
            )
        except jwt.PyJWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired internal service token.",
            )

        now = time.time()
        iat = float(payload["iat"])
        exp = float(payload["exp"])
        if exp - iat > settings.max_token_age_seconds:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Internal service token lifetime exceeds policy.",
            )
        if iat > now + 10:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Internal service token issued in the future.",
            )

        # Verify scope (least privilege)
        raw_scope = payload.get("scope", "")
        scopes = raw_scope.split() if isinstance(raw_scope, str) else list(raw_scope)
        if required_scope not in scopes:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient internal service scope.",
            )

        # Verify request method & path binding
        bound_method = payload.get("method")
        bound_path = payload.get("path")
        if bound_method and bound_method.upper() != request.method.upper():
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Service token method binding mismatch.",
            )
        if bound_path and bound_path != request.url.path:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Service token path binding mismatch.",
            )

        # Verify raw request body binding for non-GET calls
        if request.method.upper() != "GET":
            expected_hash = payload.get("body_hash")
            if not isinstance(expected_hash, str) or len(expected_hash) != 64:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Service token missing request body binding.",
                )
            raw_body = await request.body()
            actual_hash = _sha256_hex(raw_body)
            if not hmac.compare_digest(expected_hash.lower(), actual_hash.lower()):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Service token body hash mismatch.",
                )

        # Replay prevention (single-use jti)
        if not _prune_and_register_jti(str(payload["jti"]), exp):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Replayed internal service token rejected.",
            )

        # Never trust frontend-provided user identity or verification claims from body.
        return {
            "service_id": payload.get("sub", "express-backend"),
            "scopes": scopes,
            "jti": payload["jti"],
            "acting_user_id": payload.get("acting_user_id"),
        }

    return dependency
