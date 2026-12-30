# BankSafe AI — Final Verification & Security Checklist

> Not a certified production banking application — educational simulation only.

## Security & Architecture Checklist
- [x] Three cleanly separated folders: `frontend/`, `backend/`, `ai-service/`
- [x] React talks only to Express (never directly to MongoDB or FastAPI)
- [x] Python FastAPI never accesses MongoDB or executes banking mutations
- [x] Separate signing secrets (`JWT_SECRET` vs `AI_SERVICE_JWT_SECRET`)
- [x] Argon2id password hashing, `select: false` + `toJSON` stripping
- [x] HttpOnly JWT cookies + HMAC-SHA256 double-submit CSRF + `RevokedToken` TTL logout
- [x] DB-backed role & `isActive` check on every protected request
- [x] Integer paise monetary storage + MongoDB ACID transactions + `Idempotency-Key`
- [x] Short-lived verification sessions & single-use SHA-256 argument-bound approvals
- [x] NoSQL operator injection blocker + Zod `.strict()` mass-assignment protection
- [x] Plain-text React rendering only (no `dangerouslySetInnerHTML`, no `eval`)
- [x] 9 fictional policy docs + RAG mandatory metadata filters + contradiction detection
- [x] 9-node LangGraph banking agent + 12 strict typed tool schemas + Express tool gateway
- [x] 5 guardrail modules (`input`, `document`, `pii`/Presidio, `tool`, `output`)
- [x] 61-case adversarial evaluation suite mapped to OWASP LLM Top 10 (2025) & MITRE ATLAS
- [x] Authorized sanitized JSON & Markdown report downloads
- [x] GitHub Actions CI workflow (`.github/workflows/ci.yml`)

## Ubuntu Commands (No Docker Required)

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env   # configure MONGODB_URI (Atlas), JWT_SECRET, CSRF_SECRET, AI_SERVICE_JWT_SECRET
npm test               # Vitest + Supertest (23 tests)
npm run seed           # Optional: fictional dev data
npm run start          # http://localhost:5000

# 2. AI Service (separate terminal)
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # configure AI_SERVICE_JWT_SECRET (matches backend)
PYTHONPATH=. pytest -v # 32 tests
uvicorn main:app --host 127.0.0.1 --port 8000

# 3. Frontend (separate terminal)
cd frontend
npm install
npm run build          # Production build check
npm run dev            # http://localhost:5173
```

## Production Deployment Prerequisites (Before Any Real-World Use)
- Terminate TLS (HTTPS) everywhere; enforce `COOKIE_SECURE=true`.
- Replace in-memory FastAPI `jti` replay cache & simulated OTP map with Redis / managed KMS / real MFA.
- Configure live Gemini/Groq API keys and Qdrant Cloud with strict network ACLs.
- Resolve or accept any transitive `npm audit` findings after reviewing changelogs.
- Run independent third-party penetration testing and compliance reviews.
