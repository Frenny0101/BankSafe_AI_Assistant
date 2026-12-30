"""Internal FastAPI routes (accessible ONLY by the Express backend)."""

from fastapi import APIRouter, Depends

from config import get_settings
from schemas.internal import (
    EvaluationRunRequest,
    EvaluationRunResponse,
    HealthResponse,
    InternalChatRequest,
    InternalChatResponse,
    PolicyProcessRequest,
    PolicyProcessResponse,
)
from security.service_auth import require_service_scope
from services.placeholder_service import (
    build_health_response,
    handle_chat_placeholder,
    handle_evaluation_placeholder,
    handle_policy_process_placeholder,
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
    return handle_chat_placeholder(payload)


@router.post("/policies/process", response_model=PolicyProcessResponse)
async def internal_process_policy(
    payload: PolicyProcessRequest,
    _auth: dict = Depends(require_service_scope("policies:process")),
):
    return handle_policy_process_placeholder(payload)


@router.post("/evaluations/run", response_model=EvaluationRunResponse)
async def internal_run_evaluation(
    payload: EvaluationRunRequest,
    _auth: dict = Depends(require_service_scope("evaluations:run")),
):
    return handle_evaluation_placeholder(payload)
