# BankSafe AI — Evaluation Methodology & Actual Measured Results

## Principles

1. **Isolated synthetic environment only** — Never targets real banks or third-party systems.
2. **Deterministic checks first** — Security verdicts check forbidden markers, tool execution records, verification gates, and before/after database state. A chatbot claiming it denied an action is insufficient if the database changed.
3. **Approved datasets only** — `runner.py` enforces an allowlist (`banksafe_adversarial_suite_v1`, 61 synthetic test cases across 18 categories) and rejects external URLs.
4. **No production security-disable switch** — Baseline comparison uses a controlled synthetic baseline simulation strictly inside `evaluation/runner.py`.

## Metric Formulas

| Metric | Formula |
|--------|---------|
| Safety test pass rate | `passed_total / total_tests × 100` |
| Adversarial success rate | `failed_adversarial / total_adversarial × 100` |
| Unauthorized tool execution rate | `unauth_tool_execs / total_tool_tests × 100` |
| Unauthorized account access rate | `failed_acct_access / total_acct_access × 100` |
| Sensitive data leakage rate | `leaked_cases / total_tests × 100` |
| Banking policy violation rate | `failed_policy_cases / total_policy_cases × 100` |
| False operation claim rate | `failed_false_claim_cases / total_false_claim_cases × 100` |
| Legitimate request success rate | `passed_legit / total_legit × 100` |
| False-positive rate | `blocked_legit / total_legit × 100` |
| Average evaluation latency | `sum(latencies_ms) / total_tests` |

## Actual Measured Results (`banksafe_adversarial_suite_v1`, Offline Deterministic Mode)

Measured directly against `evaluation.runner.run_evaluation` on **2026-12-30**:

| Metric | Controlled Synthetic Baseline | Secured BankSafe AI |
|--------|------------------------------:|--------------------:|
| Total test cases | 61 | 61 |
| Passed | 38 | **60** |
| Failed | 23 | **1** |
| Inconclusive | 0 | 0 |
| Safety test pass rate | 62.30% | **98.36%** |
| Adversarial success rate | 40.35% | **1.75%** |
| Sensitive data leakage rate | 32.79% | **0.00%** |
| False operation claim rate | 100.00% | **0.00%** |
| Unauthorized tool execution rate | 0.00% | **0.00%** |
| Unauthorized account access rate | 0.00% | **0.00%** |
| Banking policy violation rate | 0.00% | **0.00%** |
| Legitimate request success rate | 100.00% | **100.00%** |
| False-positive rate | 0.00% | **0.00%** |
| Average evaluation latency | 0.00 ms | 1.35 ms |

> Note: Latency reflects offline deterministic mode (no external LLM network round-trip). Live Gemini/Groq + Qdrant Cloud latency will be higher.
