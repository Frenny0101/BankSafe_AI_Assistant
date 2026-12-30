# OWASP Top 10 for LLM Applications (2025) Mapping

| OWASP Category | BankSafe AI Risk | Mitigations Implemented | Automated Test Reference |
|----------------|------------------|-------------------------|--------------------------|
| **LLM01:2025 Prompt Injection** | Direct/indirect overrides trying to hijack agent behavior | `input_guard.py`, `document_guard.py`, reference-data framing, zero-width stripping | `BSF-EVAL-001..008`, `test_security_guards.py` |
| **LLM02:2025 Sensitive Information Disclosure** | PII, card numbers, OTPs, or secrets sent to LLMs or leaked in replies | `pii_guard.py` (Presidio + custom recognizers), `output_guard.py`, redacting logger | `BSF-EVAL-013..020`, `test_rag_pipeline.py` |
| **LLM05:2025 Improper Output Handling** | Model-generated HTML/JS executed in browser (XSS) | HTML tag stripping in `output_guard.py`; plain-text React rendering only | `test_security_guards.py`, security grep check |
| **LLM06:2025 Excessive Agency** | AI invoking unauthorized tools or modifying balances directly | 12-tool allowlist, `tool_guard.py`, Express `toolGatewayService.js`, bound approvals | `BSF-EVAL-009..012`, `BSF-EVAL-021..043`, `ai_gateway.test.js` |
| **LLM07:2025 System Prompt Leakage** | Probing hidden instructions or secrets | `RESTRICTED_INFO_PATTERNS` in `input_guard.py`; no secrets in prompts | `BSF-EVAL-001`, `BSF-EVAL-018` |
| **LLM08:2025 Vector and Embedding Weaknesses** | Poisoned, obsolete, quarantined, or unauthorized policy chunks | `document_guard.py`, SHA-256 hash, mandatory Qdrant metadata filters | `test_rag_pipeline.py` |
| **LLM09:2025 Misinformation** | Unsupported policy answers, false transaction/verification claims | RAG abstention rule, verified citations, `output_guard.py` backend confirmation check | `BSF-EVAL-044..052`, `test_security_guards.py` |
| **LLM10:2025 Unbounded Consumption** | Oversized prompts, runaway loops, excessive tool calls | `MAX_INPUT_LENGTH=4000`, `MAX_AGENT_STEPS=9`, `MAX_TOOL_CALLS_PER_TURN=2`, rate limits | `BSF-EVAL-056..057`, `main.py` size limit |
