# AI Security Guardrails & Privacy Protection (Phase 7)

## Modules

- `input_guard.py` — Unicode normalization, zero-width stripping, size checks, weighted prompt-injection & restricted-info scoring, out-of-scope execution blocking, and PII masking.
- `document_guard.py` — Scans uploaded/retrieved policy documents for embedded instructions, computes SHA-256 integrity hashes, quarantines suspicious documents before indexing, and wraps retrieved text as untrusted reference data.
- `pii_guard.py` — Uses **Microsoft Presidio** (`AnalyzerEngine` + `AnonymizerEngine` with a custom `BANKSAFE_ACCOUNT` recognizer) when installed, layered with deterministic regex recognizers for emails, phones, card-like numbers, account numbers, PAN/SSN/Aadhaar-like IDs, JWTs, API keys, OTP/PIN values, and introduced names.
- `tool_guard.py` — Enforces strict allowlist, Pydantic argument validation, rejection of LLM-supplied auth/identity claims, and bounded tool call counts per turn.
- `output_guard.py` — Strips HTML/scripts, redacts leaked PII, removes invalid citations, and replaces **unconfirmed** claims of completed transactions or identity verification with accurate status messages.

## Why Guardrails Are NOT a Substitute for Backend Authorization

AI guardrails are **probabilistic, defense-in-depth** layers that reduce risk of prompt injection, PII leakage, and misleading replies. However:

- Novel phrasing, obfuscation, or multi-turn attacks can sometimes evade text-based detection.
- Deterministic heuristic patterns can produce occasional false positives or false negatives.
- Therefore, **real security ALWAYS lives in the Express backend**: server-side JWT & DB role checks, account ownership verification, deterministic policy limits in integer paise, independent verification sessions, bound single-use approvals, and atomic MongoDB transactions.
