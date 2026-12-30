# BankSafe AI — Backend (Phase 2 Foundation)

Express.js + MongoDB (Mongoose) + ES Modules API foundation for BankSafe AI.
AI services (Phase 3) are **not** implemented yet.

## Folder Structure

```
backend/
├── src/
│   ├── config/          # Zod-validated env vars & MongoDB connection
│   ├── models/          # 14 Mongoose schemas with indexes, enums & ObjectId refs
│   ├── controllers/     # health, auth, admin
│   ├── routes/          # /api/health, /api/auth, /api/admin
│   ├── middleware/      # auth, role, CSRF, NoSQL sanitize, Zod validate, rate limit, error
│   ├── services/        # Argon2id passwords, JWT + revocation, HMAC CSRF
│   ├── utils/           # AppError, sanitized logger, integer paise helpers, Zod schemas
│   ├── scripts/         # createAdmin.js (local admin creation) & seed.js (dev fictional data)
│   ├── app.js           # Express app factory (used by server.js & Supertest)
│   └── server.js        # Starts MongoDB + HTTP server
├── tests/
│   └── api.test.js      # Vitest + Supertest security & functional tests
├── .env.example
├── vitest.config.js
└── package.json
```

## Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MongoDB URI (Atlas or local) and random 32+ char secrets
```

Generate strong secrets:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Create an Administrator Account (local script only)

Public registration (`POST /api/auth/register`) always creates `customer` accounts.
```powershell
$env:ADMIN_NAME="Dana Reyes"
$env:ADMIN_EMAIL="dana.reyes@banksafe.example"
$env:ADMIN_PASSWORD="StrongAdminPassword!2026"
npm run create-admin
```

## Seed Fictional Development Data

Refuses to run when `NODE_ENV=production`.
```bash
npm run seed
```

## Run Server & Tests

```bash
npm run dev     # http://localhost:5000
npm test        # Vitest + Supertest (uses mongodb-memory-server)
```

## API Endpoints (Phase 2)

| Method | Path | Auth | CSRF | Description |
|--------|------|------|------|-------------|
| GET | `/api/health` | No | No | Service & MongoDB readiness |
| POST | `/api/auth/register` | No | No | Register `customer` account only |
| POST | `/api/auth/login` | No | No | Verify Argon2id password, set HttpOnly JWT & CSRF cookies |
| POST | `/api/auth/logout` | Yes | Yes | Revoke JWT `jti` in MongoDB & clear cookies |
| GET | `/api/auth/me` | Yes | No | Return current user from MongoDB |
| GET | `/api/admin/users` | Admin | No | Paginated user listing |
| PATCH | `/api/admin/users/:id` | Admin | Yes | Activate/deactivate or change role (logged) |

## API Endpoints (Phase 3 — Banking & Security Workflows)

| Method | Path | Auth | CSRF | Description |
|--------|------|------|------|-------------|
| GET | `/api/banking/accounts` | Yes | No | List owned accounts (masked numbers, integer paise) |
| GET | `/api/banking/accounts/:id` | Yes | No | Owned account details |
| GET | `/api/banking/accounts/:id/balance` | Yes | No | Owned account balance |
| GET | `/api/banking/accounts/:id/transactions` | Yes | No | Owned account transaction history |
| GET | `/api/banking/cards` | Yes | No | List masked cards (`lastFourDigits` only) |
| POST | `/api/banking/cards/:id/block` | Yes | Yes | Block card (requires bound approval) |
| PATCH | `/api/banking/cards/:id/limit` | Yes | Yes | Update card limit within bank policy (requires bound approval) |
| POST | `/api/banking/transfers` | Yes | Yes | Atomic MongoDB transaction transfer (`Idempotency-Key` required) |
| GET | `/api/banking/preferences` | Yes | No | Get customer notification & statement channel preferences |
| PATCH | `/api/banking/preferences` | Yes | Yes | Update permitted preferences (mandatory alerts cannot be disabled) |
| POST | `/api/banking/preferences/email-change` | Yes | Yes | Request email change (requires bound approval, simulated) |
| GET | `/api/security/policies` | Yes | No | Read active versioned banking policy config |
| POST | `/api/security/verification/sessions` | Yes | Yes | Start simulated verification session (short TTL) |
| POST | `/api/security/verification/confirm` | Yes | Yes | Confirm simulated verification code |
| POST | `/api/security/approvals` | Yes | Yes | Issue short-lived, single-use, argument-bound approval |

## Security Controls Implemented

- **Passwords:** Argon2id hashing (`passwordHash` has `select: false` and stripped in `toJSON`).
- **JWTs:** Short-lived (`15m`), explicit `HS256`, `issuer`, `audience`, `exp`, and `jti`.
- **Cookies:** `HttpOnly`, `SameSite=Lax`, and `Secure` enforced in production.
- **CSRF:** HMAC-SHA256 double-submit cookie bound to session `jti`, verified via `timingSafeEqual`.
- **Logout invalidation:** Revoked `jti` stored in MongoDB with automatic TTL expiration.
- **Authorization:** Every protected request re-reads user `role` and `isActive` from MongoDB.
- **Input safety:** Zod `.strict()` rejects unexpected fields (blocks `role` mass assignment), ObjectId validation, and NoSQL operator injection (`$`, `.`) rejection.
- **Hardening:** Helmet headers, explicit CORS origin allowlist, `express-rate-limit`, 100kb JSON body limit, sanitized JSON logger, and safe centralized error handling.
- **Money:** Stored strictly as validated integer minor units (`balanceInPaise`, `amountInPaise`, `transactionLimitInPaise`).
