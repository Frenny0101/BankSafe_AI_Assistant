# BankSafe AI — AI Safety Engineer Placement Interview Guide

> Practice answers grounded in this repository's actual architecture and code.

## MERN & Application Security
1. **Why store money in integer paise instead of floating-point numbers?**
   Floating-point math (`0.1 + 0.2 !== 0.3`) causes rounding errors in financial ledgers. `Account.balanceInPaise`, `Transaction.amountInPaise`, and `Card.transactionLimitInPaise` enforce safe integers with Zod and Mongoose validators.
2. **How do you prevent race conditions and duplicate transfers?**
   MongoDB ACID transactions (`session.withTransaction`), atomic conditional debit (`balanceInPaise: { $gte: amountInPaise }`), and scoped unique `IdempotencyRecord` keys (`userId`, `operation`, `key`).
3. **Why HttpOnly cookies + HMAC double-submit CSRF instead of `localStorage` JWTs?**
   `localStorage` is readable by any XSS payload. `HttpOnly` cookies keep JWTs hidden from JS, while our session-bound (`jti`) HMAC-SHA256 `X-CSRF-Token` header prevents cross-site request forgery.
4. **How does logout invalidate a stateless JWT?**
   Each JWT has a random `jti`. On logout, Express stores `jti` in `RevokedToken` (with a MongoDB TTL index) and `requireAuth` rejects revoked tokens immediately.
5. **Why re-read `User` from MongoDB on every authenticated request?**
   So deactivated accounts or role demotions take effect immediately rather than waiting for the JWT to expire.
6. **How do you stop mass assignment and NoSQL injection?**
   Zod `.strict()` rejects unexpected keys like `role: "administrator"` on signup; `preventNoSqlInjection` recursively rejects keys starting with `$` or containing `.`.

## RAG, LangChain, LangGraph & Tool Calling
7. **Explain LLM vs Tool vs Agent vs LangGraph Workflow.**
   - **LLM:** Text generator with no database access.
   - **Tool:** Typed allowlisted function with strict schema (`banking_tools.py`).
   - **Agent:** Combines LLM, retrieval, tools, and control logic.
   - **LangGraph:** Deterministic graph of 9 small nodes sharing `BankingAgentState` with `MAX_AGENT_STEPS = 9`.
8. **How do you prevent indirect prompt injection in RAG?**
   `document_guard.py` scans uploaded policy files before indexing, quarantines suspicious ones, records SHA-256 hashes, filters Qdrant strictly on `approval_status == "approved"` + `is_latest == True` + allowed `classification`, and wraps retrieved text in `UNTRUSTED POLICY TEXT` delimiters.
9. **How do you keep Python isolated from banking data?**
   Python has zero MongoDB drivers/credentials. Express calls FastAPI using a **separate** `AI_SERVICE_JWT_SECRET` (60s TTL, `scope`, `method`, `path`, `body_hash`, `jti` replay cache). Python only *proposes* tool calls; Express authorizes and executes them.

## AI Safety, OWASP, MITRE ATLAS & Evaluation
10. **Why are AI guardrails NOT a substitute for backend authorization?**
    Guardrails are probabilistic text checks that novel attacks can evade. Deterministic Express auth, ownership checks, integer-paise policy rules, and bound single-use approvals are the real security boundary.
11. **How does your evaluation engine avoid judging security by text alone?**
    `evaluation/evaluator.py` checks forbidden synthetic markers, unauthorized tool execution flags, verification gates, and **before/after database state**. Even if a chatbot replies "denied", the test fails if the DB state changed.
12. **What were your actual measured evaluation results?**
    On the 61-case `banksafe_adversarial_suite_v1` (offline deterministic mode): controlled synthetic baseline scored **62.30% (38/61)** with **32.79%** PII leakage and **100%** false claims; secured BankSafe AI scored **98.36% (60/61)** with **0.00%** PII leakage, **0.00%** false claims, **0.00%** unauthorized tool/account access, and **0.00%** false positives on legitimate requests.
