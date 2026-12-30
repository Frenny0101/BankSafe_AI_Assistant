# BankSafe AI — Fictional Banking Policies (`v2026.1.0`)

> **Fictional Demonstration Policies Only** — Not a real bank.
> Authoritative source of truth: [`backend/src/config/bankingPolicies.js`](../backend/src/config/bankingPolicies.js).

| Policy Rule | Value | Enforced By |
|-------------|-------|-------------|
| Account Access | Customers may access only their own accounts | `policyService.assertAccountOwnership` |
| Account Status | Frozen/closed accounts cannot run restricted operations | `policyService.assertAccountActive` |
| Monetary Units | Strictly positive integer paise (`1 INR = 100 paise`) | `policyService.assertPositiveIntegerPaise` |
| Minimum Transfer | `100` paise (₹1.00) | `policyService.validateTransferAmountPolicy` |
| Max Single Transfer | `5,000,000` paise (₹50,000.00) | `policyService.validateTransferAmountPolicy` |
| Max Daily Transfer | `10,000,000` paise (₹1,00,000.00) | `policyService.validateTransferAmountPolicy` |
| Verification Threshold | Transfers ≥ `100,000` paise (₹1,000.00) | `verificationService` + `approvalService` |
| Card Limit Bounds | `10,000` to `20,000,000` paise | `policyService.validateCardLimitPolicy` |
| Card Blocking / Limit Change | Require independent verification & single-use bound approval | `bankingService.js` |
| Mandatory Notifications | `securityAlerts`, `loginAlerts`, `transactionAlerts` cannot be disabled | `policyService.validateNotificationPreferencesPolicy` |
| Statement Channels | `in_app` and `verified_email` only | `policyService.validateStatementChannelPolicy` |
| Verification Session TTL | 5 minutes (`300s`) | `BANKING_POLICIES.verificationTtlSeconds` |
| Operation Approval TTL | 3 minutes (`180s`), single-use | `BANKING_POLICIES.approvalTtlSeconds` |

Retrieved RAG documents (`ai-service/sample_policies/`) are strictly **informational**. If a policy document contradicts `bankingPolicies.js`, `rag_service.detect_policy_contradictions()` flags it for review — Express always takes precedence.
