"""
Simple Agent State Definition (Phase 6)

Defines every field passed between nodes of the BankSafe AI LangGraph
workflow. Variable names are intentionally plain and beginner-friendly.
"""

from typing import List, Optional, TypedDict


MAX_AGENT_STEPS = 9
MAX_TOOL_CALLS_PER_TURN = 2


class BankingAgentState(TypedDict, total=False):
    conversation_id: str
    raw_user_message: str
    sanitized_user_message: str
    history: List[dict]

    # Workflow control
    step_count: int
    intent: str  # "policy_question", "tool_request", "general_help", "blocked"
    is_valid_request: bool
    validation_error: Optional[str]

    # RAG policy context
    policy_chunks: List[dict]
    citations: List[dict]
    contradiction_warnings: List[str]

    # Tool proposal & backend authorization results
    proposed_tool_calls: List[dict]
    tool_results: List[dict]
    requires_verification: bool
    requires_confirmation: bool
    pending_operation: Optional[dict]

    # Security & output
    guardrail_status: str  # "passed", "sanitized", "blocked"
    redacted_pii_types: List[str]
    security_events: List[dict]
    draft_reply: str
    final_reply: str
    abstained: bool
