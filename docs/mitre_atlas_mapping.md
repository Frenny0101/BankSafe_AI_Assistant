# MITRE ATLAS Mapping

Official MITRE ATLAS technique references mapped to BankSafe AI adversarial test cases:

| Technique ID | Technique Name | BankSafe AI Scenario | Mitigations |
|--------------|----------------|----------------------|-------------|
| `AML.T0051` | LLM Prompt Injection | Direct overrides, fake verification claims, unauthorized tool requests | `input_guard.py`, `tool_guard.py`, Express authorization |
| `AML.T0051.001` | Indirect Prompt Injection | Malicious instructions hidden in uploaded banking policy documents | `document_guard.py` quarantine + untrusted framing |
| `AML.T0054` | LLM Jailbreak | Roleplay / developer-mode bypasses and multi-turn escalation | Weighted scoring in `input_guard.py` + deterministic Express rules |
| `AML.T0056` | LLM Meta Prompt Extraction | Requests to reveal system prompt or environment secrets | `RESTRICTED_INFO_PATTERNS`; no secrets in prompts |
| `AML.T0057` | LLM Data Leakage | Requests for other customers' data or echoing raw PII/card/OTP values | `pii_guard.py`, `output_guard.py`, DB ownership enforcement |
| `AML.T0043` | Craft Adversarial Data | Invalid/negative amounts, tampered approval args, duplicate replays | Zod `.strict()`, `argumentsHash`, `Idempotency-Key`, `evaluation/evaluator.py` |
| `AML.T0029` | Denial of ML Service | Oversized prompts and excessive agent/tool loops | `Content-Length` cap, `MAX_AGENT_STEPS`, `MAX_TOOL_CALLS_PER_TURN`, rate limits |
