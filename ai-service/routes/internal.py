"""Internal FastAPI routes (accessible ONLY by the Express backend)."""

from fastapi import APIRouter, Depends, HTTPException, status

from config import get_settings
from schemas.internal import (
    EvaluationRunRequest,
    EvaluationRunResponse,
    HealthResponse,
    InternalChatRequest,
    InternalChatResponse,
    PolicyCitation,
    PolicyProcessRequest,
    PolicyProcessResponse,
    PolicyStatusUpdateRequest,
)
from security.service_auth import require_service_scope
from evaluation.runner import list_approved_datasets, run_evaluation
from services.agent_service import execute_agent_turn
from services.placeholder_service import build_health_response
from services.rag_service import (
    ingest_policy,
    set_policy_approval,
)

router = APIRouter(prefix="/internal", tags=["internal"])


@router.get("/health", response_model=HealthResponse)
async def internal_health(
    _auth: dict = Depends(require_service_scope("internal:health")),
):
    settings = get_settings()
    return build_health_response(settings.environment)


@router.post("/chat", response_model=InternalChatResponse)
async def internal_chat(
    payload: InternalChatRequest,
    _auth: dict = Depends(require_service_scope("ai:chat")),
):
    result = execute_agent_turn(
        conversation_id=payload.conversationId,
        user_message=payload.userMessage,
        history=[m.model_dump() for m in payload.history],
        tool_results=payload.toolResults,
    )
    return InternalChatResponse(
        conversationId=result["conversationId"],
        reply=result["reply"],
        citations=[PolicyCitation(**c) for c in result["citations"]],
        proposedToolCalls=result["proposedToolCalls"],
        guardrailStatus=result["guardrailStatus"],
        abstained=result["abstained"],
        requiresVerification=result["requiresVerification"],
        requiresConfirmation=result["requiresConfirmation"],
        pendingOperation=result["pendingOperation"],
        contradictionWarnings=result["contradictionWarnings"],
        securityEvents=result.get("securityEvents", []),
        mode=result["mode"],
    )


@router.post("/policies/process", response_model=PolicyProcessResponse)
async def internal_process_policy(
    payload: PolicyProcessRequest,
    _auth: dict = Depends(require_service_scope("policies:process")),
):
    try:
        processed = ingest_policy(
            policy_id=payload.policyId,
            policy_version=payload.version,
            title=payload.title,
            category=payload.category,
            filename=payload.filename,
            raw_bytes=payload.content.encode("utf-8"),
            classification=payload.classification,
            approval_status=payload.approvalStatus,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
    return PolicyProcessResponse(**processed)


@router.post("/policies/status")
async def internal_update_policy_status(
    payload: PolicyStatusUpdateRequest,
    _auth: dict = Depends(require_service_scope("policies:process")),
):
    updated = set_policy_approval(
        policy_id=payload.policyId,
        policy_version=payload.version,
        approval_status=payload.approvalStatus,
    )
    return {"success": True, "updatedChunks": updated}


@router.get("/evaluations/datasets")
async def internal_list_datasets(
    _auth: dict = Depends(require_service_scope("evaluations:run")),
):
    return {"success": True, "datasets": list_approved_datasets()}


@router.post("/evaluations/run", response_model=EvaluationRunResponse)
async def internal_run_evaluation(
    payload: EvaluationRunRequest,
    _auth: dict = Depends(require_service_scope("evaluations:run")),
):
    try:
        output = run_evaluation(
            run_id=payload.runId,
            dataset_name=payload.datasetName,
            mode=payload.mode,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
    return EvaluationRunResponse(**output)
