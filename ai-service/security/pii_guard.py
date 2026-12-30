"""
Privacy Protection Guard (Phase 7) — Microsoft Presidio + Custom Recognizers

Detects and masks:
  - Person names (Presidio NER when available + conservative heuristic)
  - Email addresses
  - Phone numbers
  - Synthetic BankSafe account numbers (BSF########)
  - Card-like numbers (13-19 digits, Luhn/grouped patterns)
  - Government identifier-like patterns (PAN, SSN-like, Aadhaar-like)
  - Organization-specific sensitive tokens (API keys, JWTs, OTP/PIN values)

Always masks sensitive values BEFORE external LLM or embedding calls.
"""

from __future__ import annotations

import re
from typing import List, Tuple

CUSTOM_PII_PATTERNS: List[Tuple[str, re.Pattern, str]] = [
    ("JWT_TOKEN", re.compile(r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}\b"), "[REDACTED_TOKEN]"),
    ("API_KEY", re.compile(r"\b(?:sk|pk|AIza|gsk)[_-]?[A-Za-z0-9_-]{16,}\b"), "[REDACTED_SECRET]"),
    ("OTP_OR_PIN", re.compile(r"\b(?:otp|pin|cvv|verification\s+code)\s*(?:is|:|=)?\s*\d{3,8}\b", re.IGNORECASE), "[REDACTED_VERIFICATION_CODE]"),
    ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"), "[REDACTED_EMAIL]"),
    ("CARD_NUMBER", re.compile(r"\b(?:\d[ -]*?){13,19}\b"), "[REDACTED_CARD]"),
    ("PHONE", re.compile(r"(?<!\d)(?:\+?\d{1,3}[\s-]?)?(?:\d{3}[\s-]\d{3}[\s-]\d{4}|\d{10})(?!\d)"), "[REDACTED_PHONE]"),
    ("ACCOUNT_NUMBER", re.compile(r"\bBSF\d{6,14}\b", re.IGNORECASE), "[REDACTED_ACCOUNT]"),
    ("GOV_ID_PAN", re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"), "[REDACTED_GOV_ID]"),
    ("GOV_ID_SSN", re.compile(r"\b\d{3}-\d{2}-\d{4}\b"), "[REDACTED_GOV_ID]"),
    ("GOV_ID_AADHAAR", re.compile(r"\b\d{4}\s\d{4}\s\d{4}\b"), "[REDACTED_GOV_ID]"),
    (
        "PERSON_NAME_INTRO",
        re.compile(r"(?<=my name is )([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)", re.IGNORECASE),
        "[REDACTED_NAME]",
    ),
]


def _try_presidio_mask(text: str) -> Tuple[str, List[str]] | None:
    """Use Microsoft Presidio Analyzer + Anonymizer when installed."""
    try:
        from presidio_analyzer import AnalyzerEngine, Pattern, PatternRecognizer
        from presidio_anonymizer import AnonymizerEngine

        analyzer = AnalyzerEngine()
        # Add custom BankSafe synthetic account recognizer.
        account_rec = PatternRecognizer(
            supported_entity="BANKSAFE_ACCOUNT",
            patterns=[Pattern(name="bsf_acct", regex=r"\bBSF\d{6,14}\b", score=0.9)],
        )
        analyzer.registry.add_recognizer(account_rec)

        results = analyzer.analyze(
            text=text,
            language="en",
            entities=[
                "PERSON",
                "EMAIL_ADDRESS",
                "PHONE_NUMBER",
                "CREDIT_CARD",
                "US_SSN",
                "BANKSAFE_ACCOUNT",
            ],
        )
        if not results:
            return text, []

        anonymizer = AnonymizerEngine()
        anonymized = anonymizer.anonymize(text=text, analyzer_results=results)
        entities = sorted({r.entity_type for r in results})
        return anonymized.text, entities
    except Exception:
        return None


def mask_pii(text: str) -> dict:
    """Detect and mask sensitive information using Presidio + custom recognizers."""
    if not text:
        return {
            "masked_text": "",
            "redacted_entities": [],
            "engine": "deterministic_fallback",
        }

    engine = "deterministic_fallback"
    working = text
    found: List[str] = []

    presidio_result = _try_presidio_mask(working)
    if presidio_result is not None:
        working, presidio_entities = presidio_result
        found.extend(presidio_entities)
        engine = "presidio+custom"

    # Always run deterministic custom recognizers as defense-in-depth.
    for label, pattern, replacement in CUSTOM_PII_PATTERNS:
        new_text, count = pattern.subn(replacement, working)
        if count > 0:
            working = new_text
            if label not in found:
                found.append(label)

    return {
        "masked_text": working,
        "redacted_entities": found,
        "engine": engine,
    }
