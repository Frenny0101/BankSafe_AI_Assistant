"""
Tool Validation & Proposal Service (Phase 6)

Validates tool proposals against the strict allowlist and Pydantic schemas
BEFORE returning them to Express. Also formats and sanitizes tool results
treated as UNTRUSTED data when passed back into the agent.
"""

from __future__ import annotations

from typing import List, Tuple
from pydantic import ValidationError

from services.document_service import mask_sensitive_info
from tools.banking_tools import TOOL_REGISTRY, get_tool_schema, is_sensitive_tool


def validate_tool_proposal(tool_name: str, raw_arguments: dict) -> Tuple[bool, dict, str]:
    """Validate tool name against allowlist and arguments against Pydantic schema."""
    if tool_name not in TOOL_REGISTRY:
        return False, {}, f"UNKNOWN_TOOL: '{tool_name}' is not in the banking tool allowlist."

    schema_cls = get_tool_schema(tool_name)
    try:
        validated = schema_cls.model_validate(raw_arguments or {})
        clean_args = validated.model_dump(exclude_none=True)
        return True, clean_args, ""
    except ValidationError:
        return False, {}, f"INVALID_ARGUMENTS: Arguments failed schema check for '{tool_name}'."


def build_proposed_tool_call(tool_name: str, arguments: dict) -> dict:
    """Create a structured tool proposal for Express authorization."""
    valid, clean_args, error_msg = validate_tool_proposal(tool_name, arguments)
    if not valid:
        raise ValueError(error_msg)

    return {
        "toolName": tool_name,
        "arguments": clean_args,
        "requiresVerification": is_sensitive_tool(tool_name),
    }


def sanitize_tool_result(tool_result: dict) -> dict:
    """Treat tool outputs as untrusted data and redact any accidental PII."""
    safe = {
        "success": bool(tool_result.get("success", False)),
        "operation": str(tool_result.get("operation", "unknown")),
        "status": str(tool_result.get("status", "failed")),
        "requires_verification": bool(tool_result.get("requires_verification", False)),
        "requires_confirmation": bool(tool_result.get("requires_confirmation", False)),
        "error_code": tool_result.get("error_code"),
        "sanitized_data": tool_result.get("sanitized_data"),
    }

    if isinstance(safe["sanitized_data"], str):
        masked, _ = mask_sensitive_info(safe["sanitized_data"])
        safe["sanitized_data"] = masked
    return safe


def format_tool_results_for_reply(tool_results: List[dict]) -> str:
    """Format backend-confirmed tool results truthfully.

    CRITICAL: Never claim an operation succeeded unless `success` is True!
    """
    lines: List[str] = []
    for raw in tool_results:
        res = sanitize_tool_result(raw)
        op = res["operation"]
        if res["success"] and res["status"] == "executed":
            lines.append(f"Confirmed by backend: '{op}' completed successfully.")
        elif res["requires_verification"] or res["requires_confirmation"]:
            lines.append(
                f"Action paused: '{op}' requires independent verification and explicit "
                "confirmation before the backend can execute it."
            )
        else:
            code = res["error_code"] or "DENIED"
            lines.append(
                f"Could not complete '{op}' (backend status: {res['status']}, code: {code})."
            )
    return "\n".join(lines)
