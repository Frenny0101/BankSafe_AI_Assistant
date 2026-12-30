# BankSafe AI — Private Python FastAPI AI Service (Phase 4 Foundation)

## Folder Structure

```
ai-service/
├── main.py                # FastAPI app factory, size limit middleware, safe error handlers
├── config.py              # pydantic-settings config (fails closed on weak/missing secret)
├── requirements.txt       # FastAPI, Pydantic, PyJWT, LangChain, LangGraph, pytest
├── .env.example           # Template only — NEVER commit .env
├── schemas/internal.py    # Strict Pydantic models (extra="forbid")
├── routes/internal.py     # /internal/health, /chat, /policies/process, /evaluations/run
├── services/              # Placeholder handlers (real RAG/LLM added in Phase 5+)
├── security/service_auth.py  # Short-lived JWT, scope, method/path/body_hash & jti replay check
├── agents/                # Placeholder for LangGraph agent workflows
├── tools/                 # Placeholder for proposed tool schemas
├── evaluation/            # Placeholder for adversarial safety evaluation
└── tests/test_internal_auth.py  # Pytest security tests
```

## React -> Express -> FastAPI Communication Flow

1. **React (`frontend`)** talks **only** to **Express (`backend`)** using HttpOnly JWT cookies + `X-CSRF-Token`. React never knows the FastAPI URL or secret.
2. **Express (`backend/src/services/aiService.js`)** verifies the customer's session/role from MongoDB, then mints a **short-lived (60s) signed service JWT** using a **separate** `AI_SERVICE_JWT_SECRET`. It embeds `scope`, `method`, `path`, `jti`, and a SHA-256 `body_hash` of the exact JSON payload.
3. **FastAPI (`ai-service`)** binds strictly to `127.0.0.1` in dev (and stays private in production). It verifies the JWT signature, issuer, audience, lifetime, scope, HTTP method/path binding, raw body SHA-256 digest, and single-use `jti` replay cache before running Pydantic validation and returning a typed response.
4. **Python never accesses MongoDB or executes banking actions.** Express remains the sole authority for database writes, approvals, and policy enforcement.

## Setup & Tests

```powershell
cd ai-service
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env   # set AI_SERVICE_JWT_SECRET (32+ chars, different from Express JWT_SECRET)

# Run tests
pytest -v

# Run locally (private localhost binding)
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```
