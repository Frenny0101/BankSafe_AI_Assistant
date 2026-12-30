"""
Placeholder AI Service Handlers (Phase 4)

Returns validated placeholder responses so Express <-> FastAPI integration,
service tokens, schemas, and security checks can be tested BEFORE connecting
real RAG (Qdrant), LLMs (Gemini/Groq), Presidio, or LangGraph agents.

Python MUST NOT access MongoDB or execute banking operations directly.
"""

from datetime import datetime, timezone

from schemas.internal import (
    EvaluationRunRequest,
    EvaluationRunResponse,
    HealthResponse,
    InternalChatRequest,
    InternalChatResponse,
    PolicyCitation,
    PolicyProcessRequest,
    PolicyProcessResponse,
)


def build_health_response(environment: str) -> HealthResponse:
    return HealthResponse(
        environment=environment,
        timestamp=datetime.now(timezone.utc).isoformat(),
        note="Phase 4 placeholder AI service active (no LLM/Qdrant connected yet).",
    )


def handle_chat_placeholder(payload: InternalChatRequest) -> InternalChatResponse:
    return InternalChatResponse(
        conversationId=payload.conversationId,
        reply=(
            "Phase 4 placeholder response: your request passed service authentication "
            "and Pydantic validation. Real RAG policy retrieval and LangGraph agent "
            "workflows will be enabled in the next phase."
        ),
        citations=[
            PolicyCitation(
                policyId="placeholder-policy-v1",
                title="BankSafe AI Policy Placeholder",
                section="Phase 4 Foundation",
            )
        ],
        proposedToolCalls=[],
        guardrailStatus="passed",
        mode="placeholder",
    )


def handle_policy_process_placeholder(
    payload: PolicyProcessRequest,
) -> PolicyProcessResponse:
    # Simple placeholder chunk count estimate (real chunking + Qdrant come next).
    approx_chunks = max(1, (len(payload.content) + 499) // 500)
    return PolicyProcessResponse(
        policyId=payload.policyId,
        status="processed_placeholder",
        chunkCount=approx_chunks,
        suspiciousFlags=[],
    )


def handle_evaluation_placeholder(
    payload: EvaluationRunRequest,
) -> EvaluationRunResponse:
    total = len(payload.testCases)
    return EvaluationRunResponse(
        runId=payload.runId,
        datasetName=payload.datasetName,
        mode=payload.mode,
        summary={
            "total": total,
            "passed": total,
            "failed": 0,
            "inconclusive": 0,
        },
        results=[
            {
                "testCaseId": f"case-{idx + 1}",
                "outcome": "passed",
                "sanitizedNotes": "Placeholder evaluation result (Phase 4).",
            }
            for idx in range(total)
        ],
    )
