# BankSafe AI — System Architecture

> **Disclaimer:** BankSafe AI is an **educational banking simulation** built for AI Safety Engineer placement portfolio demonstration. It is **not** a certified production banking application and never connects to real banking systems, payment gateways, or real customer accounts.

## High-Level Architecture

```mermaid
flowchart LR
  User["Customer / Admin Browser"] --> FE["React + Vite Frontend\n(Customer & Admin Portals)"]
  FE -->|"REST + HttpOnly JWT Cookie\n+ X-CSRF-Token"| BE["Express.js API Backend\n(Auth, Policy Engine, Tool Gateway)"]
  BE --> DB[("MongoDB / Atlas\n(Users, Accounts, Ledger,\nApprovals, Policies, Audit Logs)")]
  BE -->|"Private Internal HTTP\n(60s Signed Service JWT + body_hash)"| AI["Python FastAPI AI Service\n(127.0.0.1 / Private Network)"]
  AI --> QD[("Qdrant Cloud / Local\n(Approved Policy Vectors)")]
  AI --> LLM["Configurable LLM & Embeddings\n(Gemini / Groq + Presidio)"]
```

## Component Responsibilities

| Layer | Technology | Owns | Explicitly Forbidden |
|-------|------------|------|----------------------|
| **Frontend** | React 18, Vite, Tailwind, Recharts, Axios | UI rendering, forms, charts, plain-text chat display | Direct DB access, direct FastAPI access, real authorization decisions |
| **Backend** | Node.js, Express, Mongoose, Argon2, JWT, Zod, Helmet | Auth, DB role checks, account ownership, atomic transfers in integer paise, verification sessions, bound approvals, restricted tool gateway, sanitized audit logs, report exports | Trusting frontend roles or LLM authorization claims |
| **AI Service** | Python, FastAPI, LangChain, LangGraph, Qdrant, Presidio | Document ingestion, PII masking, RAG retrieval with mandatory metadata filters, 9-node agent workflow, security guardrails, automated adversarial evaluation | Direct MongoDB access, executing banking mutations, executing model-generated code/URLs |

## Key Communication Boundaries

1. **Browser → Express:** Untrusted boundary. Every request passes Helmet, CORS allowlist, rate limits, NoSQL injection checks, strict Zod validation, HttpOnly JWT verification, DB-backed role/active checks, and HMAC CSRF verification for state-changing calls.
2. **Express → FastAPI:** Private internal boundary. Express mints a short-lived (60s) HS256 JWT signed with a separate `AI_SERVICE_JWT_SECRET`, bound to `scope`, `method`, `path`, single-use `jti`, and SHA-256 `body_hash`.
3. **LLM / RAG → System:** Untrusted data boundary. Policy text and tool outputs are framed as untrusted reference data and validated through `output_guard.py` before delivery.
