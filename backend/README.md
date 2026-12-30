# Backend (Phase 2 — not yet implemented)

This directory will host the Express.js API server that the frontend
talks to. It is intentionally EMPTY in Phase 1 so the frontend can run
standalone with mock data.

Planned structure (created in Phase 2):
- `src/` — routes, controllers, models, middleware, services
- Express.js + MongoDB (Mongoose) + JWT + Argon2 + Zod + Helmet + express-rate-limit
- REST API only; the React frontend must not talk to MongoDB directly

See `../PROJECT_RULES.md` for the full architecture and security requirements.
