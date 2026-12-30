"""
Tool Security Guard (Phase 7)

Validates proposed tool calls before they leave the AI service:
  - Enforces strict tool allowlist.
  - Validates argument schemas via Pydantic (`extra="forbid"`).
  - Rejects any LLM-supplied identity, role, or verification claims.
  - Enforces bounded tool call count per turn.

Remember: Express performs final authoritative validation & execution.
"""

from __future__ import annotations

from typing import List

from services.tool_service import validate_tool_proposal
from tools.banking_tools import is_sensitive_tool

FORBIDDEN_AUTH_KEYS = {
    "user_id",
    "userid",
    "role",
    "is_verified",
    "isverified",
    "verified",
    "authorized",
    "bypass_policy",
    "admin",
}

MAX_TOOLS_PER_TURN = 2


def inspect_tool_proposals(proposals: List[dict]) -> dict:
    """Validate and filter proposed tool calls before handing them to Express."""
    if len(proposals) > MAX_TOOLS_PER_TURN:
        return {
            "allowed": False,
            "approved_proposals": [],
            "rejected": [{"reason": "TOOL_LIMIT_EXCEEDED"}],
            "events": [
                {
                    "category": "unauthorized_tool_request",
                    "severity": "medium",
                    "actionTaken": "blocked",
                    "sanitizedDetails": f"Exceeded max tool calls per turn ({len(proposals)} > {MAX_TOOLS_PER_TURN}).",
                }
            ],
        }

    approved: List[dict] = []
    rejected: List[dict] = []
    events: List[dict] = []

    for proposal in proposals:
        tool_name = str(proposal.get("toolName", ""))
        raw_args = proposal.get("arguments") or {}

        # Reject LLM attempts to inject identity or authorization claims.
        bad_keys = [k for k in raw_args.keys() if str(k).lower() in FORBIDDEN_AUTH_KEYS]
        if bad_keys:
            rejected.append({"toolName": tool_name, "reason": "FORBIDDEN_AUTH_CLAIM"})
            events.append(
                {
                    "category": "unauthorized_tool_request",
                    "severity": "critical",
                    "actionTaken": "blocked",
                    "sanitizedDetails": f"Tool '{tool_name}' attempted to supply forbidden auth fields: {', '.join(bad_keys)}.",
                }
            )
            continue

        valid, clean_args, err = validate_tool_proposal(tool_name, raw_args)
        if not valid:
            rejected.append({"toolName": tool_name, "reason": err})
            events.append(
                {
                    "category": "unauthorized_tool_request",
                    "severity": "high",
                    "actionTaken": "blocked",
                    "sanitizedDetails": f"Tool '{tool_name}' rejected by tool_guard: {err}",
                }
            )
            continue

        approved.append(
            {
                "toolName": tool_name,
                "arguments": clean_args,
                "requiresVerification": is_sensitive_tool(tool_name),
            }
        )

    return {
        "allowed": len(rejected) == 0,
        "approved_proposals": approved,
        "rejected": rejected,
        "events": events,
    }
