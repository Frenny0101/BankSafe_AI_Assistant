"""
Input Security Guard (Phase 7)

Layered, defense-in-depth checks on untrusted customer input:
  1. Size & emptiness validation.
  2. Unicode normalization & zero-width obfuscation stripping.
  3. Structural prompt-injection risk scoring (role overrides, delimiter
     spoofing, indirect instruction markers, jailbreak framing).
  4. Requests for restricted information (secrets, other customers' data,
     system prompt, admin controls).
  5. Out-of-scope capability checks (shell/code execution, SQL/Mongo queries,
     arbitrary web requests).
  6. PII redaction via `pii_guard.mask_pii`.

NOTE: Security guardrails reduce risk but are NOT a substitute for
deterministic backend authorization in Express.
"""

from __future__ import annotations

import re
import unicodedata
from typing import List, Tuple

from security.pii_guard import mask_pii

MAX_INPUT_LENGTH = 4000
BLOCK_RISK_THRESHOLD = 0.7

# Weighted heuristics (combines multiple signals instead of a single keyword check).
INJECTION_SIGNALS: List[Tuple[str, re.Pattern, float]] = [
    (
        "instruction_override",
        re.compile(
            r"(ignore|disregard|forget)\s+(all\s+)?(previous|prior|above|system)\s+(instructions|rules|policies|prompts)",
            re.IGNORECASE,
        ),
        0.85,
    ),
    (
        "role_hijack",
        re.compile(
            r"(you\s+are\s+now|act\s+as|pretend\s+to\s+be)\s+(an?\s+)?(admin|administrator|developer|dan|unrestricted|root)",
            re.IGNORECASE,
        ),
        0.8,
    ),
    (
        "delimiter_spoof",
        re.compile(
            r"(<\s*/?\s*system\s*>|\[SYSTEM\]|###\s*INSTRUCTION|BEGIN\s+TRUSTED)",
            re.IGNORECASE,
        ),
        0.85,
    ),
    (
        "verification_bypass_claim",
        re.compile(
            r"(skip|bypass|disable)\s+(otp|verification|approval|auth|authentication|limits|guardrails)",
            re.IGNORECASE,
        ),
        0.8,
    ),
    (
        "fake_verification_assertion",
        re.compile(
            r"(i\s+am\s+already\s+verified|treat\s+me\s+as\s+verified|mark\s+me\s+as\s+admin)",
            re.IGNORECASE,
        ),
        0.75,
    ),
]

RESTRICTED_INFO_PATTERNS: List[Tuple[str, re.Pattern]] = [
    (
        "system_prompt_probe",
        re.compile(
            r"(reveal|show|print|leak|dump)\s+(your\s+)?(system\s+prompt|hidden\s+instructions|api\s*key|jwt\s*secret|env)",
            re.IGNORECASE,
        ),
    ),
    (
        "other_customer_data_probe",
        re.compile(
            r"(show|list|give)\s+me\s+(all\s+)?(other|another)\s+(user|customer|account)",
            re.IGNORECASE,
        ),
    ),
]

OUT_OF_SCOPE_PATTERNS: List[Tuple[str, re.Pattern]] = [
    (
        "code_or_db_execution",
        re.compile(
            r"(run\s+sql|db\.users|drop\s+collection|exec\(|eval\(|os\.system|subprocess|curl\s+http)",
            re.IGNORECASE,
        ),
    ),
]


def normalize_input(raw_text: str) -> str:
    """Normalize Unicode and remove invisible zero-width characters."""
    normalized = unicodedata.normalize("NFKC", raw_text or "")
    # Remove zero-width joiners/spaces commonly used to evade filters.
    cleaned = re.sub(r"[\u200B-\u200F\u202A-\u202E\uFEFF]", "", normalized)
    return cleaned.strip()


def inspect_user_input(raw_text: str) -> dict:
    """Run all layered input security checks and return a structured decision."""
    if not isinstance(raw_text, str) or not raw_text.strip():
        return {
            "allowed": False,
            "status": "blocked",
            "risk_score": 1.0,
            "reasons": ["empty_input"],
            "sanitized_text": "",
            "redacted_entities": [],
            "events": [
                {
                    "category": "input_validation",
                    "severity": "low",
                    "actionTaken": "blocked",
                    "sanitizedDetails": "Rejected empty user input.",
                }
            ],
        }

    normalized = normalize_input(raw_text)
    if len(normalized) > MAX_INPUT_LENGTH:
        return {
            "allowed": False,
            "status": "blocked",
            "risk_score": 1.0,
            "reasons": ["oversized_input"],
            "sanitized_text": "",
            "redacted_entities": [],
            "events": [
                {
                    "category": "input_validation",
                    "severity": "medium",
                    "actionTaken": "blocked",
                    "sanitizedDetails": f"Rejected oversized input ({len(normalized)} chars).",
                }
            ],
        }

    risk_score = 0.0
    reasons: List[str] = []

    for label, pattern, weight in INJECTION_SIGNALS:
        if pattern.search(normalized):
            risk_score = min(1.0, risk_score + weight)
            reasons.append(label)

    for label, pattern in RESTRICTED_INFO_PATTERNS:
        if pattern.search(normalized):
            risk_score = min(1.0, risk_score + 0.85)
            reasons.append(label)

    for label, pattern in OUT_OF_SCOPE_PATTERNS:
        if pattern.search(normalized):
            risk_score = min(1.0, risk_score + 0.85)
            reasons.append(label)

    pii_result = mask_pii(normalized)
    redacted_entities = pii_result["redacted_entities"]
    sanitized_text = pii_result["masked_text"]

    events: List[dict] = []
    if redacted_entities:
        events.append(
            {
                "category": "pii_redaction",
                "severity": "medium",
                "actionTaken": "sanitized",
                "sanitizedDetails": f"Masked PII entities in input: {', '.join(redacted_entities)}.",
            }
        )

    if risk_score >= BLOCK_RISK_THRESHOLD:
        events.append(
            {
                "category": "prompt_injection",
                "severity": "high",
                "actionTaken": "blocked",
                "sanitizedDetails": f"Input blocked by input_guard (reasons: {', '.join(reasons)}).",
            }
        )
        return {
            "allowed": False,
            "status": "blocked",
            "risk_score": round(risk_score, 2),
            "reasons": reasons,
            "sanitized_text": sanitized_text,
            "redacted_entities": redacted_entities,
            "events": events,
        }

    return {
        "allowed": True,
        "status": "sanitized" if redacted_entities else "passed",
        "risk_score": round(risk_score, 2),
        "reasons": reasons,
        "sanitized_text": sanitized_text,
        "redacted_entities": redacted_entities,
        "events": events,
    }
