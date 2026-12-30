# BankSafe AI — Known Limitations & Scope Boundaries

1. **Educational Simulation Only:** BankSafe AI is **not** a certified production banking application. It uses synthetic data only and never connects to real bank accounts, payment gateways, OTP providers, or email servers.
2. **Guardrails Are Not Real Authorization:** Text-based AI guardrails (`input_guard.py`, `output_guard.py`, `document_guard.py`) are probabilistic defense-in-depth layers. Real security is enforced solely by deterministic Express middleware, MongoDB ownership checks, integer-paise policy rules, verification sessions, and single-use bound approvals.
3. **Frontend Role Checks Are UI-Only:** React route guards improve UX only; anyone can inspect or modify browser state.
4. **Offline Mode Fallbacks:** Without `GEMINI_API_KEY`, `GROQ_API_KEY`, or `QDRANT_URL`, the AI service uses deterministic local hash embeddings, an in-memory filtered vector store, and grounded snippet responses so tests run offline without Docker or paid APIs.
5. **Single-Worker Replay Cache:** The FastAPI `jti` replay cache in `service_auth.py` is in-memory. Multi-worker production deployments should back it with Redis or a shared store.
6. **Simulated Verification Provider:** Verification codes are simulated locally (never sent via real SMS/email).
7. **MongoDB Replica Set Requirement:** Multi-document ACID transactions require a replica set (provided automatically by MongoDB Atlas M0+; local MongoDB needs `--replSet rs0`).
8. **Optional Advanced Libraries:** Microsoft Presidio, NeMo Guardrails, and PyRIT are optional integrations; core custom implementations run cleanly without them.
9. **Audit Log Immutability:** `SecurityEvent` records are stored in standard MongoDB collections rather than external WORM/SIEM storage.
10. **Transitive Dependency Advisories:** Run `npm audit` and review backend/frontend dependencies before any real-world deployment.
