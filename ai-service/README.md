# AI Service (Phase 3 — not yet implemented)

This directory will host the Python FastAPI service (LangChain/LangGraph
agents, RAG with Qdrant, Gemini embeddings, prompt-injection detection,
PII protection with Microsoft Presidio, output guardrails, and automated
adversarial evaluation). It is intentionally EMPTY in Phase 1.

Planned structure (created in Phase 3):
- `app/` — FastAPI routes, agents, guards, evaluation harness
- Python + FastAPI + LangChain/LangGraph + Qdrant + Pydantic + Presidio
- Must NOT access MongoDB directly; the AI agent never modifies banking
  records — Express validates and executes every proposed tool call.

See `../PROJECT_RULES.md` for the full architecture and security requirements.
