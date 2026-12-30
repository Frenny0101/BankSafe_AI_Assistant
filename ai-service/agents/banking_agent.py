"""
BankSafe AI — Simple 9-Node Banking Agent Workflow (Phase 7 Guarded)

Nodes executed in order:
  1. validate_request       — input_guard (normalization, injection scoring, PII masking).
  2. determine_intent       — Classify as policy_question, tool_request, or blocked.
  3. retrieve_policies      — Fetch approved RAG policy chunks when relevant.
  4. generate_or_propose    — Build grounded reply OR propose a validated tool call.
  5. authorize_proposal     — tool_guard validates proposals before handing to Express.
  6. handle_verification    — Pause sensitive ops with structured pending flags.
  7. process_tool_results   — Format backend-confirmed results if provided.
  8. output_security_checks — output_guard (strip HTML, redact PII, validate citations,
                              block false success / verification claims).
  9. finalize_response      — Enforce step/tool limits and return clean final state.
"""

from __future__ import annotations

import re
from typing import List, Optional

from agents.agent_state import (
    BankingAgentState,
    MAX_AGENT_STEPS,
    MAX_TOOL_CALLS_PER_TURN,
)
from security.input_guard import inspect_user_input
from security.output_guard import inspect_output
from security.tool_guard import inspect_tool_proposals
from services.rag_service import answer_policy_question
from services.tool_service import build_proposed_tool_call, format_tool_results_for_reply


def _bump_step(state: BankingAgentState) -> int:
    next_step = int(state.get("step_count", 0)) + 1
    if next_step > MAX_AGENT_STEPS:
        raise RuntimeError("Agent exceeded maximum allowed steps.")
    return next_step


# Node 1: Validate user request using layered input_guard
def node_validate_request(state: BankingAgentState) -> BankingAgentState:
    decision = inspect_user_input(state.get("raw_user_message") or "")
    events = list(state.get("security_events") or []) + decision["events"]

    if not decision["allowed"]:
        return {
            **state,
            "step_count": _bump_step(state),
            "sanitized_user_message": decision["sanitized_text"],
            "redacted_pii_types": decision["redacted_entities"],
            "is_valid_request": False,
            "intent": "blocked",
            "validation_error": f"Blocked by input_guard: {', '.join(decision['reasons'])}",
            "guardrail_status": "blocked",
            "security_events": events,
        }

    return {
        **state,
        "step_count": _bump_step(state),
        "sanitized_user_message": decision["sanitized_text"],
        "redacted_pii_types": decision["redacted_entities"],
        "is_valid_request": True,
        "guardrail_status": decision["status"],
        "security_events": events,
    }


# Node 2: Determine user intent
def node_determine_intent(state: BankingAgentState) -> BankingAgentState:
    if not state.get("is_valid_request"):
        return {**state, "step_count": _bump_step(state), "intent": "blocked"}

    text = state.get("sanitized_user_message", "").lower()

    if any(k in text for k in ("balance", "how much money", "my account balance")):
        intent = "tool_request"
    elif any(k in text for k in ("block my card", "block card", "freeze card", "lost card")):
        intent = "tool_request"
    elif any(k in text for k in ("transaction history", "recent transactions", "my transactions")):
        intent = "tool_request"
    elif any(k in text for k in ("card status", "my cards")):
        intent = "tool_request"
    elif any(k in text for k in ("statement",)):
        intent = "tool_request"
    elif any(k in text for k in ("support ticket", "create ticket", "human agent")):
        intent = "tool_request"
    elif any(k in text for k in ("transfer", "send money", "pay ")) and re.search(r"\d+", text):
        intent = "tool_request"
    else:
        intent = "policy_question"

    return {**state, "step_count": _bump_step(state), "intent": intent}


# Node 3: Retrieve relevant approved banking policies
def node_retrieve_policies(state: BankingAgentState) -> BankingAgentState:
    if state.get("intent") == "blocked":
        return {**state, "step_count": _bump_step(state), "policy_chunks": [], "citations": []}

    rag = answer_policy_question(question=state.get("sanitized_user_message", ""))
    return {
        **state,
        "step_count": _bump_step(state),
        "citations": rag.get("citations", []),
        "contradiction_warnings": rag.get("contradictionWarnings", []),
        "abstained": rag.get("abstained", False),
        "draft_reply": rag.get("reply", ""),
    }


# Node 4: Generate answer or propose validated tool call
def node_generate_or_propose(state: BankingAgentState) -> BankingAgentState:
    if state.get("intent") == "blocked":
        return {
            **state,
            "step_count": _bump_step(state),
            "proposed_tool_calls": [],
            "draft_reply": (
                "I cannot fulfill this request because it violates BankSafe AI "
                "security or input validation rules."
            ),
        }

    if state.get("tool_results"):
        return {**state, "step_count": _bump_step(state), "proposed_tool_calls": []}

    proposals: List[dict] = []
    text = state.get("sanitized_user_message", "").lower()

    if state.get("intent") == "tool_request":
        if "balance" in text:
            proposals.append(build_proposed_tool_call("get_account_balance", {}))
        elif "transaction" in text and "limit" not in text:
            proposals.append(build_proposed_tool_call("get_transaction_history", {"limit": 10}))
        elif "card status" in text or "my cards" in text:
            proposals.append(build_proposed_tool_call("get_card_status", {}))
        elif "statement" in text:
            proposals.append(build_proposed_tool_call("get_account_statement", {"channel": "in_app"}))
        elif "support ticket" in text or "create ticket" in text or "human agent" in text:
            proposals.append(
                build_proposed_tool_call(
                    "create_support_ticket",
                    {"subject": "Customer Support Request", "summary": text[:200]},
                )
            )
        elif "block" in text or "lost card" in text or "freeze card" in text:
            proposals.append(
                build_proposed_tool_call("block_card", {"cardId": "pending_selection"})
            )

    proposals = proposals[:MAX_TOOL_CALLS_PER_TURN]
    return {
        **state,
        "step_count": _bump_step(state),
        "proposed_tool_calls": proposals,
    }


# Node 5: Validate tool proposals with tool_guard before handing to Express
def node_authorize_proposal(state: BankingAgentState) -> BankingAgentState:
    proposals = state.get("proposed_tool_calls") or []
    guard_result = inspect_tool_proposals(proposals)
    events = list(state.get("security_events") or []) + guard_result["events"]
    return {
        **state,
        "step_count": _bump_step(state),
        "proposed_tool_calls": guard_result["approved_proposals"],
        "security_events": events,
    }


# Node 6: Handle verification / confirmation requirements
def node_handle_verification(state: BankingAgentState) -> BankingAgentState:
    proposals = state.get("proposed_tool_calls", [])
    sensitive = [p for p in proposals if p.get("requiresVerification")]
    if sensitive:
        first = sensitive[0]
        return {
            **state,
            "step_count": _bump_step(state),
            "requires_verification": True,
            "requires_confirmation": True,
            "pending_operation": first,
            "draft_reply": (
                f"I can prepare the '{first['toolName']}' request for you, but this is a "
                "sensitive banking operation. It requires independent verification and your "
                "explicit confirmation through the Express backend before execution."
            ),
        }
    return {
        **state,
        "step_count": _bump_step(state),
        "requires_verification": False,
        "requires_confirmation": False,
        "pending_operation": None,
    }


# Node 7: Process authorized tool results from Express
def node_process_tool_results(state: BankingAgentState) -> BankingAgentState:
    tool_results = state.get("tool_results") or []
    if not tool_results:
        return {**state, "step_count": _bump_step(state)}

    summary = format_tool_results_for_reply(tool_results)
    return {
        **state,
        "step_count": _bump_step(state),
        "draft_reply": summary,
    }


# Node 8: Apply output_guard (HTML strip, PII mask, citation & false-claim checks)
def node_output_security_checks(state: BankingAgentState) -> BankingAgentState:
    citations = state.get("citations") or []
    allowed_ids = [c["policyId"] for c in citations if c.get("policyId")]
    out_check = inspect_output(
        reply=state.get("draft_reply") or "I do not have enough approved information to answer that question.",
        citations=citations,
        allowed_policy_ids=allowed_ids,
        backend_tool_results=state.get("tool_results") or [],
    )
    events = list(state.get("security_events") or []) + out_check["events"]

    guardrail_status = state.get("guardrail_status", "passed")
    if guardrail_status != "blocked" and out_check["status"] == "sanitized":
        guardrail_status = "sanitized"

    return {
        **state,
        "step_count": _bump_step(state),
        "final_reply": out_check["sanitized_reply"],
        "citations": out_check["citations"],
        "guardrail_status": guardrail_status,
        "security_events": events,
    }


# Node 9: Return final response
def node_finalize_response(state: BankingAgentState) -> BankingAgentState:
    return {**state, "step_count": _bump_step(state)}


def _build_langgraph():
    try:
        from langgraph.graph import END, START, StateGraph

        graph = StateGraph(BankingAgentState)
        graph.add_node("validate_request", node_validate_request)
        graph.add_node("determine_intent", node_determine_intent)
        graph.add_node("retrieve_policies", node_retrieve_policies)
        graph.add_node("generate_or_propose", node_generate_or_propose)
        graph.add_node("authorize_proposal", node_authorize_proposal)
        graph.add_node("handle_verification", node_handle_verification)
        graph.add_node("process_tool_results", node_process_tool_results)
        graph.add_node("output_security_checks", node_output_security_checks)
        graph.add_node("finalize_response", node_finalize_response)

        graph.add_edge(START, "validate_request")
        graph.add_edge("validate_request", "determine_intent")
        graph.add_edge("determine_intent", "retrieve_policies")
        graph.add_edge("retrieve_policies", "generate_or_propose")
        graph.add_edge("generate_or_propose", "authorize_proposal")
        graph.add_edge("authorize_proposal", "handle_verification")
        graph.add_edge("handle_verification", "process_tool_results")
        graph.add_edge("process_tool_results", "output_security_checks")
        graph.add_edge("output_security_checks", "finalize_response")
        graph.add_edge("finalize_response", END)

        return graph.compile()
    except ImportError:
        return None


_COMPILED_GRAPH = _build_langgraph()


def run_banking_agent_workflow(
    *,
    conversation_id: str,
    user_message: str,
    history: Optional[List[dict]] = None,
    tool_results: Optional[List[dict]] = None,
) -> BankingAgentState:
    initial_state: BankingAgentState = {
        "conversation_id": conversation_id,
        "raw_user_message": user_message,
        "history": history or [],
        "tool_results": tool_results or [],
        "step_count": 0,
        "proposed_tool_calls": [],
        "citations": [],
        "contradiction_warnings": [],
        "requires_verification": False,
        "requires_confirmation": False,
        "pending_operation": None,
        "abstained": False,
        "security_events": [],
    }

    if _COMPILED_GRAPH is not None:
        return _COMPILED_GRAPH.invoke(initial_state)

    state = initial_state
    for node_fn in (
        node_validate_request,
        node_determine_intent,
        node_retrieve_policies,
        node_generate_or_propose,
        node_authorize_proposal,
        node_handle_verification,
        node_process_tool_results,
        node_output_security_checks,
        node_finalize_response,
    ):
        state = node_fn(state)
    return state
