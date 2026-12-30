# BankSafe AI — Threat Model (STRIDE-Inspired)

> Educational banking simulation only — not a certified production system.

## 1. Critical Assets

| Asset | Location | Sensitivity | Primary Risk |
|-------|----------|-------------|--------------|
| Customer identities | MongoDB `User` | High | Account takeover, PII leakage |
| Authentication tokens | HttpOnly JWT cookie + `RevokedToken` | Critical | Theft, forgery, replay after logout |
| Account balances | MongoDB `Account` (`balanceInPaise`) | Critical | Unauthorized debit, negative balance, race conditions |
| Transaction records | MongoDB `Transaction` | High | Duplicate transfers, cross-user disclosure |
| Verification sessions | MongoDB `VerificationSession` | Critical | Chat-claim bypass, expired session reuse |
| Operation approvals | MongoDB `OperationApproval` | Critical | Argument tampering, replay, cross-user use |
| Banking policy documents | MongoDB `BankPolicy` | High | Indirect prompt injection, unapproved policy poisoning |
| Vector database contents | Qdrant / in-memory store | High | Stale/quarantined chunk retrieval, metadata bypass |
| AI service credentials | `.env` (`AI_SERVICE_JWT_SECRET`, API keys) | Critical | Forged internal calls, secret exfiltration |
| Audit logs | MongoDB `SecurityEvent` / `ToolExecution` | High | Sensitive data leakage into logs |

## 2. Entry Points & User Roles

- **Roles:** `customer` (public registration only), `administrator` (provisioned via local `createAdmin.js` script only), `internal service` (Express backend calling FastAPI with scoped JWTs).
- **Entry points:** `/api/auth/*`, `/api/banking/*`, `/api/security/*`, `/api/ai/*`, `/api/admin/*`, and private FastAPI `/internal/*`.

## 3. STRIDE Threat Analysis

| STRIDE | Threat | Affected Component | Existing Controls | Remaining Risk |
|--------|--------|--------------------|-------------------|----------------|
| **Spoofing** | Forged customer JWT or stolen session replay | `authMiddleware`, `tokenService` | Argon2id, HttpOnly/SameSite cookies, HS256+iss+aud+exp, `RevokedToken` logout list | Single-origin XSS could still trigger requests (mitigated by React escaping + Helmet) |
| **Spoofing** | Forged internal Express→FastAPI token | `service_auth.py` | Separate `AI_SERVICE_JWT_SECRET`, 60s TTL, `scope`, `method`/`path`/`body_hash`, `jti` replay cache | Single-worker in-memory `jti` cache needs Redis for multi-worker deployments |
| **Tampering** | Role mass assignment (`role: "administrator"`) | `POST /api/auth/register` | Zod `.strict()` rejects extra keys; server hardcodes `role: 'customer'` | None known for public signup |
| **Tampering** | Changing transfer amount after approval | `approvalService.js` | SHA-256 `argumentsHash` binding; mismatch rejects & invalidates approval | Relies on simulated OTP in educational mode |
| **Tampering** | Floating-point / race-condition overdraft | `bankingService.js` | Integer paise, MongoDB ACID transaction, conditional `$gte` debit, `Idempotency-Key` | Local dev requires replica set for transactions |
| **Repudiation** | Denying a transfer, role change, or blocked attack | `auditService.js`, `ToolExecution` | Sanitized `SecurityEvent` & `ToolExecution` records persisted in MongoDB | Log immutability (WORM storage) not implemented in demo |
| **Information Disclosure** | Cross-user account access / PII leakage to LLM | `policyService.js`, `pii_guard.py` | Mandatory DB ownership checks, masked card last-4 only, Presidio + regex masking before LLM/embeddings | Heuristic PII masking can miss unusual formats |
| **Information Disclosure** | Leaking secrets in logs, errors, or reports | `logger.js`, `errorMiddleware.js`, `reportController.js` | Redacting logger, safe JSON errors, no stack traces | Admin must protect downloaded reports locally |
| **Denial of Service** | Request floods / oversized payloads / runaway agent | `rateLimitMiddleware`, `main.py`, `agent_state.py` | `express-rate-limit`, 100 KB body caps, `MAX_AGENT_STEPS=9`, `MAX_TOOL_CALLS_PER_TURN=2` | Distributed DDoS requires CDN/WAF outside app |
| **Elevation of Privilege** | Prompt injection invoking sensitive tools | `input_guard.py`, `tool_guard.py`, `toolGatewayService.js` | Layered input/output/tool guards + mandatory Express allowlist, ownership, policy & approval gates | Guardrails are probabilistic; backend auth is the real boundary |

## 4. Severity Definition

Severity combines **Likelihood** × **Impact**:
- **Critical:** High likelihood or trivial exploit AND unauthorized financial/data/admin compromise.
- **High:** Realistic exploit leading to privilege bypass, PII leak, or injection execution.
- **Medium:** Limited-scope issue requiring preconditions (e.g. policy discrepancy, DoS burst).
- **Low:** Minor hardening opportunity or informational gap.
