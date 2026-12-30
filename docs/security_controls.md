# BankSafe AI — Security Controls Matrix

| Control Domain | Implemented Mechanism | Key File(s) |
|----------------|----------------------|-------------|
| Password Security | Argon2id (`memoryCost: 19456`, `timeCost: 2`) + `select: false` | `backend/src/services/passwordService.js`, `models/User.js` |
| Session & Token Security | Short-lived (15m) HS256 JWT in `HttpOnly` cookie, `iss`/`aud`/`exp`/`jti`, server-side `RevokedToken` TTL revocation | `backend/src/services/tokenService.js`, `middleware/authMiddleware.js` |
| CSRF Protection | HMAC-SHA256 double-submit cookie bound to session `jti`, verified with `timingSafeEqual` | `backend/src/services/csrfService.js`, `middleware/csrfMiddleware.js` |
| Authorization | DB-backed role & `isActive` check on every request; account ownership enforced in services | `middleware/authMiddleware.js`, `services/policyService.js` |
| Input Hardening | Recursive `$`/`.` NoSQL operator blocker, Zod `.strict()` mass-assignment defense, ObjectId checks, 100 KB body cap | `middleware/sanitizeMiddleware.js`, `utils/validation.js` |
| Financial Integrity | Integer paise, versioned `BANKING_POLICIES`, MongoDB ACID transactions, atomic `$gte` debit, `Idempotency-Key` | `config/bankingPolicies.js`, `services/bankingService.js` |
| Verification & Approvals | 5-min simulated `VerificationSession`; 3-min single-use `OperationApproval` bound to `(userId, operation, SHA-256 args)` | `services/verificationService.js`, `services/approvalService.js` |
| Internal Service Auth | Separate `AI_SERVICE_JWT_SECRET`, 60s token, `scope`, `method`/`path`/`body_hash`, `jti` replay cache, TLS enforcement | `backend/src/services/aiService.js`, `ai-service/security/service_auth.py` |
| RAG Document Security | PDF/TXT allowlist, safe filenames, SHA-256 integrity hash, suspicious instruction quarantine, mandatory metadata filters | `ai-service/services/document_service.py`, `services/vector_service.py` |
| AI Guardrails & PII | `input_guard`, `document_guard`, `pii_guard` (Presidio + custom recognizers), `tool_guard`, `output_guard` | `ai-service/security/*.py` |
| Restricted Tool Gateway | 12-tool allowlist, Zod `.strict()`, no dynamic code/queries/URLs, trusted `req.user` identity | `backend/src/services/toolGatewayService.js` |
| Safe UI Rendering | Plain-text React rendering only (no `dangerouslySetInnerHTML`); frontend checks clearly documented as UI-only | `frontend/src/pages/customer/AIAssistant.jsx` |
