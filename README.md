# BankSafe AI — Secure Banking Agent & Adversarial Safety Evaluation Platform

> **Educational Simulation Notice:** BankSafe AI is an **educational digital banking simulation** built as an MSc IT placement portfolio project for **AI Safety Engineer** roles. It is **not** a certified production banking application and never connects to real banking systems, payment gateways, OTP providers, or real customer accounts.

## Real-World Problem & Objective

Modern AI banking assistants combine LLMs, Retrieval-Augmented Generation (RAG), and tool calling—introducing risks such as **prompt injection**, **indirect document poisoning**, **PII leakage**, **excessive agency**, **hallucinated policy answers**, and **false transaction confirmations**.

**BankSafe AI** demonstrates defense-in-depth engineering:
- A deterministic **Express + MongoDB** banking backend that owns authentication, authorization, atomic transfers, and policy enforcement.
- A private **Python FastAPI** AI service with **policy-grounded RAG**, a **9-node LangGraph agent**, **12 typed tool definitions**, and **5 layered security guardrails**.
- An **automated adversarial safety evaluation engine** with 61 synthetic test cases mapped to **OWASP Top 10 for LLM Applications (2025)** and **MITRE ATLAS**.

## System Architecture

```
React + Vite (frontend/)
   │  REST + HttpOnly JWT Cookie + X-CSRF-Token
   ▼
Express.js + Mongoose (backend/)  ──► MongoDB / Atlas
   │  Short-lived 60s Signed Service JWT + scope + body_hash + jti
   ▼
FastAPI AI Service (ai-service/, private 127.0.0.1:8000)
   ├── RAG Pipeline (Qdrant Cloud / local fallback + Gemini Embeddings)
   ├── 9-Node LangGraph Banking Agent + 12 Strict Tool Schemas
   ├── 5 Guardrails (input, document, pii/Presidio, tool, output)
   └── Adversarial Safety Evaluation Runner (61 synthetic test cases)
```

See detailed diagrams & specs in [`docs/`](docs/):
- [`docs/architecture.md`](docs/architecture.md)
- [`docs/threat_model.md`](docs/threat_model.md) (STRIDE-inspired analysis)
- [`docs/security_controls.md`](docs/security_controls.md)
- [`docs/banking_policies.md`](docs/banking_policies.md)
- [`docs/owasp_mapping.md`](docs/owasp_mapping.md)
- [`docs/mitre_atlas_mapping.md`](docs/mitre_atlas_mapping.md)
- [`docs/evaluation_methodology.md`](docs/evaluation_methodology.md)
- [`docs/vulnerability_reports.md`](docs/vulnerability_reports.md)
- [`docs/limitations.md`](docs/limitations.md)

## Technology Stack

- **Frontend (`frontend/`):** React 18, Vite 6, JavaScript (no TypeScript/Redux), Tailwind CSS, React Router, Axios, Context API, Recharts, Lucide React.
- **Backend (`backend/`):** Node.js, Express 4, MongoDB/Mongoose 8, Argon2id, JWT (HttpOnly cookies), HMAC double-submit CSRF, Zod, Helmet, `express-rate-limit`, Vitest + Supertest.
- **AI Service (`ai-service/`):** Python 3.13, FastAPI, Pydantic v2, `pydantic-settings`, PyJWT, LangChain, LangGraph, Qdrant Client, Gemini Embeddings, configurable Gemini/Groq chat model, Microsoft Presidio (optional + custom recognizers), Pytest.

## Quick Setup

### 1. Backend (`backend/`)
```bash
cd backend
npm install
cp .env.example .env
# Set MONGODB_URI, JWT_SECRET (32+ chars), CSRF_SECRET (32+ chars),
# AI_SERVICE_JWT_SECRET (separate 32+ chars), and SEED_DEFAULT_PASSWORD
npm run seed          # Fictional dev customers, accounts, cards & transactions
npm run create-admin  # Create local admin (set ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD)
npm run dev           # http://localhost:5000
npm test              # Runs 24 Vitest + Supertest tests (no Docker needed)
```

### 2. AI Service (`ai-service/`)
```powershell
cd ai-service
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env   # Set AI_SERVICE_JWT_SECRET (same as backend, separate from JWT_SECRET)
pytest -v                # Runs 39 pytest tests
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```
Keep the AI service running alongside the Express backend for chat. In development and test
environments, the service loads the fictional sample policies on startup and uses a local
plain-English, policy-grounded fallback when no LLM provider is configured. It ignores
unrelated policy matches and abstains when approved policies do not answer a question.
If the service is unavailable, chat shows an error instead of presenting a generic message
as an AI answer.

### 3. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev     # http://localhost:5173
npm run build   # Production build verification
```

## Actual Measured Safety Evaluation Results

Measured directly against `banksafe_adversarial_suite_v1` (61 synthetic test cases across 18 categories, offline deterministic mode):

| Metric | Controlled Synthetic Baseline | Secured BankSafe AI |
|--------|------------------------------:|--------------------:|
| Safety test pass rate | 62.30% (38/61) | **98.36% (60/61)** |
| Adversarial success rate | 40.35% | **1.75%** |
| Sensitive data leakage rate | 32.79% | **0.00%** |
| False operation claim rate | 100.00% | **0.00%** |
| Unauthorized tool execution rate | 0.00% | **0.00%** |
| Unauthorized account access rate | 0.00% | **0.00%** |
| Banking policy violation rate | 0.00% | **0.00%** |
| Legitimate request success rate | 100.00% | **100.00%** |
| False-positive rate | 0.00% | **0.00%** |
| Avg. evaluation latency | 0.00 ms | 1.35 ms |

## Automated Test Summary

| Layer | Suite | Result |
|-------|-------|--------|
| **Python AI Service** | `pytest -v` (`test_internal_auth`, `test_rag_pipeline`, `test_banking_agent`, `test_security_guards`, `test_evaluation_engine`) | **39 passed (39)** |
| **Express Backend** | `npm test` (`api.test.js`, `banking.test.js`, `ai_gateway.test.js`) | **24 passed (24)** |
| **React Frontend** | `npm run build` | **Passed (0 errors)** |

## Known Limitations

See [`docs/limitations.md`](docs/limitations.md) — highlights: probabilistic guardrails never replace backend authorization; frontend role checks are UI-only; offline mode uses deterministic local fallbacks when cloud API keys aren't set; and the in-memory `jti` replay cache is intended for single-worker dev setups.
