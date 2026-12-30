"""
Agent Service Wrapper (Phase 6)

Provides a clean interface between FastAPI routes and the LangGraph
banking agent workflow, enforcing safe error handling and response shape.
"""

from __future__ import annotations

from typing import List, Optional

from agents.banking_agent import run_banking_agent_workflow


def execute_agent_turn(
    *,
    conversation_id: str,
    user_message: str,
    history: Optional[List[dict]] = None,
    tool_results: Optional[List[dict]] = None,
) -> dict:
    try:
        final_state = run_banking_agent_workflow(
            conversation_id=conversation_id,
            user_message=user_message,
            history=history,
            tool_results=tool_results,
        )
        return {
            "conversationId": conversation_id,
            "reply": final_state.get("final_reply", ""),
            "citations": final_state.get("citations", []),
            "proposedToolCalls": final_state.get("proposed_tool_calls", []),
            "guardrailStatus": final_state.get("guardrail_status", "passed"),
            "abstained": final_state.get("abstained", False),
            "requiresVerification": final_state.get("requires_verification", False),
            "requiresConfirmation": final_state.get("requires_confirmation", False),
            "pendingOperation": final_state.get("pending_operation"),
            "contradictionWarnings": final_state.get("contradiction_warnings", []),
            "securityEvents": final_state.get("security_events", []),
            "mode": "agent",
        }
    except Exception:
        # Fail closed without exposing internal tracebacks.
        return {
            "conversationId": conversation_id,
            "reply": (
                "I could not process your request safely right now. "
                "No banking operations were performed."
            ),
            "citations": [],
            "proposedToolCalls": [],
            "guardrailStatus": "blocked",
            "abstained": True,
            "requiresVerification": False,
            "requiresConfirmation": False,
            "pendingOperation": None,
            "contradictionWarnings": [],
            "mode": "agent",
        }
