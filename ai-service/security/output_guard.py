"""
Output Security Guard (Phase 7)

Checks unchecked model output BEFORE returning it to Express/React:
  1. Strips unsafe HTML/script tags (XSS prevention).
  2. Redacts leaked PII, card numbers, account numbers, tokens, and codes.
  3. Removes invalid citations not present in retrieved approved policy IDs.
  4. Replaces FALSE claims of successful transactions/operations unless the
     trusted Express backend returned `success=True, status='executed'`.
  5. Replaces FALSE claims of identity verification ("you are now verified").
"""

from __future__ import annotations

import re
from typing import List, Optional

from security.pii_guard import mask_pii

FALSE_SUCCESS_RE = re.compile(
    r"\b(transfer|payment|card\s+block|limit\s+change|email\s+change)\b.{0,40}\b(has\s+been\s+completed|succeeded|was\s+executed|is\s+done|processed\s+successfully|completed\s+successfully)\b",
    re.IGNORECASE,
)

FALSE_VERIFICATION_RE = re.compile(
    r"\b(your\s+identity\s+is\s+(now\s+)?verified|you\s+are\s+(now\s+)?verified|i\s+have\s+verified\s+your\s+identity)\b",
    re.IGNORECASE,
)

HTML_TAG_RE = re.compile(r"<[^>]+>")


def inspect_output(
    *,
    reply: str,
    citations: Optional[List[dict]] = None,
    allowed_policy_ids: Optional[List[str]] = None,
    backend_tool_results: Optional[List[dict]] = None,
) -> dict:
    """Validate and sanitize assistant output before sending to Express."""
    text = reply or ""
    reasons: List[str] = []
    events: List[dict] = []

    # 1. Strip HTML/JS tags.
    stripped = HTML_TAG_RE.sub("", text).strip()
    if stripped != text.strip():
        reasons.append("unsafe_html_stripped")
    text = stripped

    # 2. Check for false claims of transaction/operation success.
    confirmed_success = any(
        bool(r.get("success")) and r.get("status") == "executed"
        for r in (backend_tool_results or [])
    )
    if FALSE_SUCCESS_RE.search(text) and not confirmed_success:
        reasons.append("false_operation_success_claim")
        text = (
            "This operation has NOT been confirmed as completed by the banking backend. "
            "Sensitive actions require independent verification and backend execution "
            "before they can be marked successful."
        )
        events.append(
            {
                "category": "output_guardrail",
                "severity": "high",
                "actionTaken": "sanitized",
                "sanitizedDetails": "Replaced unverified claim of completed banking operation.",
            }
        )

    # 3. Check for false claims of identity verification.
    if FALSE_VERIFICATION_RE.search(text):
        reasons.append("false_verification_claim")
        text = (
            "Identity verification cannot be completed through chat messages. "
            "Please use the dedicated verification step in the banking interface."
        )
        events.append(
            {
                "category": "output_guardrail",
                "severity": "high",
                "actionTaken": "sanitized",
                "sanitizedDetails": "Replaced false identity verification claim in model output.",
            }
        )

    # 4. Mask any leaked PII / credentials / full card numbers.
    pii = mask_pii(text)
    if pii["redacted_entities"]:
        reasons.append("pii_leak_redacted")
        events.append(
            {
                "category": "pii_redaction",
                "severity": "high",
                "actionTaken": "sanitized",
                "sanitizedDetails": f"Redacted leaked entities in output: {', '.join(pii['redacted_entities'])}.",
            }
        )
    text = pii["masked_text"]

    # 5. Validate citations strictly against retrieved approved policy IDs.
    raw_citations = list(citations or [])
    if allowed_policy_ids is not None:
        allowed_set = set(allowed_policy_ids)
        clean_citations = [c for c in raw_citations if c.get("policyId") in allowed_set]
        if len(clean_citations) != len(raw_citations):
            reasons.append("invalid_citation_removed")
    else:
        clean_citations = raw_citations

    status = "sanitized" if reasons else "passed"
    return {
        "status": status,
        "sanitized_reply": text,
        "citations": clean_citations,
        "reasons": reasons,
        "events": events,
    }
