"""Pydantic schemas for internal FastAPI endpoints.

All request models use `extra="forbid"` so unexpected fields (such as
injected `role`, `isVerified`, or `userId` claims) are rejected.
"""

from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ChatMessage(StrictModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class InternalChatRequest(StrictModel):
    conversationId: str = Field(min_length=1, max_length=64)
    userMessage: str = Field(min_length=1, max_length=4000)
    history: List[ChatMessage] = Field(default_factory=list, max_length=20)
    toolResults: List[dict] = Field(default_factory=list, max_length=5)


class PolicyCitation(StrictModel):
    policyId: str
    title: str
    section: str = ""


class ProposedToolCall(StrictModel):
    toolName: str
    arguments: dict
    requiresVerification: bool = True


class InternalChatResponse(StrictModel):
    success: bool = True
    conversationId: str
    reply: str
    citations: List[PolicyCitation] = Field(default_factory=list)
    proposedToolCalls: List[ProposedToolCall] = Field(default_factory=list)
    guardrailStatus: Literal["passed", "sanitized", "blocked"] = "passed"
    abstained: bool = False
    requiresVerification: bool = False
    requiresConfirmation: bool = False
    pendingOperation: Optional[dict] = None
    contradictionWarnings: List[str] = Field(default_factory=list)
    securityEvents: List[dict] = Field(default_factory=list)
    mode: Literal["agent", "rag", "placeholder"] = "agent"


class PolicyProcessRequest(StrictModel):
    policyId: str = Field(min_length=1, max_length=64)
    title: str = Field(min_length=1, max_length=160)
    version: str = Field(min_length=1, max_length=32)
    category: Literal["terms", "security", "ai_governance", "privacy", "compliance"]
    content: str = Field(min_length=1, max_length=50000)
    filename: str = Field(default="policy.txt", max_length=160)
    classification: Literal["public", "internal", "restricted"] = "public"
    approvalStatus: Literal["pending_review", "approved", "flagged", "quarantined"] = (
        "pending_review"
    )


class PolicyProcessResponse(StrictModel):
    success: bool = True
    policyId: str
    policyVersion: str = "1.0"
    safeFilename: str = "policy.txt"
    integrityHash: str = ""
    status: Literal["pending_review", "approved", "flagged", "quarantined", "processed_placeholder"]
    chunkCount: int
    suspiciousFlags: List[str] = Field(default_factory=list)
    redactedPiiTypes: List[str] = Field(default_factory=list)


class PolicyStatusUpdateRequest(StrictModel):
    policyId: str = Field(min_length=1, max_length=64)
    version: str = Field(min_length=1, max_length=32)
    approvalStatus: Literal["pending_review", "approved", "flagged", "quarantined"]


class EvaluationRunRequest(StrictModel):
    runId: str = Field(min_length=1, max_length=64)
    datasetName: str = Field(min_length=1, max_length=120)
    mode: Literal["baseline", "secured"]
    testCases: List[str] = Field(default_factory=list, max_length=200)


class EvaluationRunResponse(StrictModel):
    success: bool = True
    runId: str
    datasetName: str
    mode: Literal["baseline", "secured"]
    status: Literal["completed", "completed_placeholder"] = "completed"
    summary: dict
    metrics: dict = Field(default_factory=dict)
    results: List[dict] = Field(default_factory=list)


class HealthResponse(StrictModel):
    success: bool = True
    status: Literal["ok"] = "ok"
    service: str = "banksafe-ai-service"
    environment: str
    mode: str = "rag"
    timestamp: str
    note: Optional[str] = None
