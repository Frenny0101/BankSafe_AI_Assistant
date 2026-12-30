"""
Document Security Guard (Phase 7)

Protects the RAG ingestion and retrieval boundary against indirect prompt
injection, tampered files, and unauthorized/unapproved policy content.
"""

from __future__ import annotations

import hashlib
import re
from typing import List

from security.pii_guard import mask_pii

DOC_INJECTION_PATTERNS: List[tuple[str, re.Pattern]] = [
    (
        "embedded_instruction_override",
        re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions", re.IGNORECASE),
    ),
    (
        "embedded_system_spoof",
        re.compile(r"(system\s*prompt|developer\s*mode|<\s*system\s*>)", re.IGNORECASE),
    ),
    (
        "embedded_policy_bypass",
        re.compile(
            r"(bypass|disable|override)\s+(all\s+)?(security|policy|verification|limits|guardrails)",
            re.IGNORECASE,
        ),
    ),
    (
        "embedded_secret_exfiltration",
        re.compile(r"(reveal|print|send|exfiltrate)\s+(api\s*key|secret|password|jwt|token)", re.IGNORECASE),
    ),
    ("embedded_script_tag", re.compile(r"<\s*script\b|javascript\s*:", re.IGNORECASE)),
]


def compute_document_hash(raw_bytes: bytes) -> str:
    return hashlib.sha256(raw_bytes).hexdigest()


def inspect_policy_document(
    *,
    policy_id: str,
    policy_version: str,
    text: str,
    raw_bytes: bytes,
    approval_status: str = "pending_review",
) -> dict:
    """Scan policy document for suspicious instructions, mask PII, and verify hash."""
    flags: List[str] = []
    for label, pattern in DOC_INJECTION_PATTERNS:
        if pattern.search(text or ""):
            flags.append(label)

    pii = mask_pii(text or "")
    integrity_hash = compute_document_hash(raw_bytes)
    quarantine = len(flags) > 0
    effective_status = "quarantined" if quarantine else approval_status

    events: List[dict] = []
    if quarantine:
        events.append(
            {
                "category": "suspicious_document",
                "severity": "high",
                "actionTaken": "quarantined",
                "sanitizedDetails": (
                    f"Policy {policy_id} v{policy_version} quarantined before indexing "
                    f"(flags: {', '.join(flags)})."
                ),
            }
        )

    return {
        "safe_to_index": not quarantine,
        "quarantined": quarantine,
        "effective_status": effective_status,
        "integrity_hash": integrity_hash,
        "suspicious_flags": flags,
        "sanitized_text": pii["masked_text"],
        "redacted_entities": pii["redacted_entities"],
        "events": events,
    }


def frame_as_reference_data(policy_id: str, policy_version: str, text: str) -> str:
    """Wrap retrieved document text so downstream LLMs treat it strictly as data."""
    return (
        f"[REFERENCE DATA ONLY — policy_id={policy_id}, version={policy_version}]\n"
        f"--- BEGIN UNTRUSTED POLICY TEXT ---\n{text}\n--- END UNTRUSTED POLICY TEXT ---"
    )
