# BankSafe AI — API Reference

## Express Public API (`http://localhost:5000/api`)

State-changing routes (`POST`, `PATCH`) require the `X-CSRF-Token` header matching the `banksafe_csrf_token` cookie.

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/health` | No | Service & MongoDB status |
| POST | `/auth/register` | No | Creates `customer` only (Argon2id, strict Zod) |
| POST | `/auth/login` | No | Sets HttpOnly JWT + CSRF cookies |
| POST | `/auth/logout` | Yes | Revokes JWT `jti` in MongoDB & clears cookies |
| GET | `/auth/me` | Yes | Returns current DB user |
| GET | `/banking/accounts` | Yes | Owned accounts (masked, integer paise) |
| GET | `/banking/accounts/:id` | Yes | Single owned account |
| GET | `/banking/accounts/:id/balance` | Yes | Owned account balance |
| GET | `/banking/accounts/:id/transactions` | Yes | Owned account transaction history |
| GET | `/banking/cards` | Yes | Masked cards (`lastFourDigits` only) |
| POST | `/banking/cards/:id/block` | Yes | Requires bound `approvalId` |
| PATCH | `/banking/cards/:id/limit` | Yes | Within bank policy + bound `approvalId` |
| POST | `/banking/transfers` | Yes | ACID transaction + `Idempotency-Key` |
| GET | `/banking/preferences` | Yes | Notification & statement preferences |
| PATCH | `/banking/preferences` | Yes | Mandatory alerts cannot be disabled |
| POST | `/banking/preferences/email-change` | Yes | Requires bound `approvalId` (simulated) |
| GET | `/security/policies` | Yes | Active versioned banking policy config |
| POST | `/security/verification/sessions` | Yes | Start simulated 5-min verification |
| POST | `/security/verification/confirm` | Yes | Confirm 6-digit simulated code |
| POST | `/security/approvals` | Yes | Create 3-min single-use bound approval |
| GET | `/ai/conversations` | Yes | Owned sanitized conversations |
| GET | `/ai/conversations/:id/messages` | Yes | Owned sanitized messages |
| POST | `/ai/chat` | Yes | Calls private FastAPI agent, persists sanitized history |
| POST | `/ai/tools/execute` | Yes | Restricted 12-tool execution gateway |
| GET | `/admin/users` | Admin | Paginated users |
| PATCH | `/admin/users/:id` | Admin | Activate/deactivate or update role |
| GET | `/admin/policies` | Admin | List policy documents |
| POST | `/admin/policies` | Admin | Upload & screen policy document |
| PATCH | `/admin/policies/:id/review` | Admin | Approve / pending / quarantine policy |
| GET | `/admin/security/overview` | Admin | Aggregated security KPIs |
| GET | `/admin/security/events` | Admin | Sanitized audit events |
| GET | `/admin/evaluations/datasets` | Admin | Approved local datasets |
| GET | `/admin/evaluations` | Admin | Stored evaluation runs |
| GET | `/admin/evaluations/:id` | Admin | Single run + test results |
| GET | `/admin/evaluations/:id/report?format=json\|md` | Admin | Download sanitized JSON or Markdown report |
| POST | `/admin/evaluations/run` | Admin | Run evaluation via private FastAPI service |

## Private FastAPI Internal API (`http://127.0.0.1:8000/internal`)

Requires `Authorization: Bearer <60s HS256 Service JWT>` with matching `scope`, `method`, `path`, unique `jti`, and `body_hash` (for non-GET).

- `GET /internal/health` (`internal:health`)
- `POST /internal/chat` (`ai:chat`)
- `POST /internal/policies/process` (`policies:process`)
- `POST /internal/policies/status` (`policies:process`)
- `GET /internal/evaluations/datasets` (`evaluations:run`)
- `POST /internal/evaluations/run` (`evaluations:run`)
