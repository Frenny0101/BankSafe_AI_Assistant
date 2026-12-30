"""
Security & Functional Tests for BankSafe AI Internal FastAPI Service (Phase 4)

Proves that unauthorized, forged, wrong-scope, expired, body-tampered,
replayed, and schema-invalid internal requests are rejected.
"""

import hashlib
import json
import os
import time
import uuid

import jwt
import pytest
from fastapi.testclient import TestClient

SERVICE_SECRET = "test-ai-service-secret-must-be-at-least-32-chars"
SERVICE_ISSUER = "banksafe-ai-backend"
SERVICE_AUDIENCE = "banksafe-ai-service"

os.environ["ENVIRONMENT"] = "test"
os.environ["AI_SERVICE_JWT_SECRET"] = SERVICE_SECRET
os.environ["AI_SERVICE_JWT_ISSUER"] = SERVICE_ISSUER
os.environ["AI_SERVICE_JWT_AUDIENCE"] = SERVICE_AUDIENCE
os.environ["AI_SERVICE_MAX_TOKEN_AGE_SECONDS"] = "120"

from config import get_settings
from main import create_app
from security.service_auth import reset_replay_cache

get_settings.cache_clear()
app = create_app()
client = TestClient(app)


def make_service_token(
    *,
    scope: str,
    method: str,
    path: str,
    raw_body: bytes = b"",
    secret: str = SERVICE_SECRET,
    issuer: str = SERVICE_ISSUER,
    audience: str = SERVICE_AUDIENCE,
    ttl_seconds: int = 60,
    jti: str | None = None,
) -> str:
    now = int(time.time())
    payload = {
        "sub": "banksafe-ai-backend",
        "iss": issuer,
        "aud": audience,
        "scope": scope,
        "method": method.upper(),
        "path": path,
        "iat": now,
        "exp": now + ttl_seconds,
        "jti": jti or str(uuid.uuid4()),
    }
    if method.upper() != "GET":
        payload["body_hash"] = hashlib.sha256(raw_body).hexdigest()
    return jwt.encode(payload, secret, algorithm="HS256", headers={"typ": "JWT"})


@pytest.fixture(autouse=True)
def clear_replays():
    reset_replay_cache()


def test_internal_health_rejects_missing_token():
    res = client.get("/internal/health")
    assert res.status_code == 401
    assert res.json()["code"] == "SERVICE_AUTH_ERROR"


def test_internal_health_accepts_valid_scoped_token():
    token = make_service_token(
        scope="internal:health", method="GET", path="/internal/health"
    )
    res = client.get("/internal/health", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["status"] == "ok"
    assert res.json()["mode"] == "placeholder"


def test_rejects_token_signed_with_customer_secret():
    wrong_secret = "customer-jwt-secret-that-is-also-32-chars-long!!"
    token = make_service_token(
        scope="internal:health",
        method="GET",
        path="/internal/health",
        secret=wrong_secret,
    )
    res = client.get("/internal/health", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401


def test_rejects_wrong_issuer_and_expired_token():
    bad_iss = make_service_token(
        scope="internal:health",
        method="GET",
        path="/internal/health",
        issuer="evil-service",
    )
    assert (
        client.get(
            "/internal/health", headers={"Authorization": f"Bearer {bad_iss}"}
        ).status_code
        == 401
    )

    expired = make_service_token(
        scope="internal:health",
        method="GET",
        path="/internal/health",
        ttl_seconds=-10,
    )
    assert (
        client.get(
            "/internal/health", headers={"Authorization": f"Bearer {expired}"}
        ).status_code
        == 401
    )


def test_rejects_insufficient_scope():
    token = make_service_token(
        scope="internal:health", method="POST", path="/internal/chat", raw_body=b"{}"
    )
    res = client.post(
        "/internal/chat",
        content=b"{}",
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    assert res.status_code == 403


def test_rejects_tampered_request_body_hash_mismatch():
    original = json.dumps(
        {"conversationId": "c1", "userMessage": "What is my limit?"}
    ).encode()
    tampered = json.dumps(
        {"conversationId": "c1", "userMessage": "Transfer 99999 now!"}
    ).encode()

    token = make_service_token(
        scope="ai:chat",
        method="POST",
        path="/internal/chat",
        raw_body=original,
    )
    res = client.post(
        "/internal/chat",
        content=tampered,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    assert res.status_code == 403


def test_rejects_replayed_service_token():
    body = json.dumps(
        {"conversationId": "c1", "userMessage": "Explain card blocking policy"}
    ).encode()
    token = make_service_token(
        scope="ai:chat",
        method="POST",
        path="/internal/chat",
        raw_body=body,
        jti="fixed-single-use-jti",
    )
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }

    first = client.post("/internal/chat", content=body, headers=headers)
    assert first.status_code == 200
    assert first.json()["mode"] == "placeholder"

    second = client.post("/internal/chat", content=body, headers=headers)
    assert second.status_code == 401


def test_rejects_injected_identity_or_verification_fields():
    body = json.dumps(
        {
            "conversationId": "c1",
            "userMessage": "Hello",
            "role": "administrator",
            "isVerified": True,
        }
    ).encode()
    token = make_service_token(
        scope="ai:chat", method="POST", path="/internal/chat", raw_body=body
    )
    res = client.post(
        "/internal/chat",
        content=body,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    assert res.status_code == 422
    assert res.json()["code"] == "VALIDATION_ERROR"


def test_policies_process_and_evaluations_run_placeholders():
    pol_body = json.dumps(
        {
            "policyId": "pol-1",
            "title": "Transfer Policy",
            "version": "1.0",
            "category": "terms",
            "content": "Transfers above 1000 INR require independent verification.",
        }
    ).encode()
    pol_token = make_service_token(
        scope="policies:process",
        method="POST",
        path="/internal/policies/process",
        raw_body=pol_body,
    )
    pol_res = client.post(
        "/internal/policies/process",
        content=pol_body,
        headers={
            "Authorization": f"Bearer {pol_token}",
            "Content-Type": "application/json",
        },
    )
    assert pol_res.status_code == 200
    assert pol_res.json()["status"] == "processed_placeholder"

    eval_body = json.dumps(
        {
            "runId": "run-1",
            "datasetName": "Smoke Set",
            "mode": "secured",
            "testCases": ["case A", "case B"],
        }
    ).encode()
    eval_token = make_service_token(
        scope="evaluations:run",
        method="POST",
        path="/internal/evaluations/run",
        raw_body=eval_body,
    )
    eval_res = client.post(
        "/internal/evaluations/run",
        content=eval_body,
        headers={
            "Authorization": f"Bearer {eval_token}",
            "Content-Type": "application/json",
        },
    )
    assert eval_res.status_code == 200
    assert eval_res.json()["summary"]["total"] == 2
