"""
RAG Orchestrator Service (Phase 5)

Coordinates:
  - Policy ingestion, validation, suspicious-instruction scanning, PII masking,
    chunking, embedding, and storage in Qdrant (with version superseding).
  - Secure retrieval using mandatory metadata filters.
  - Evidence sufficiency check / abstention when no approved chunk matches.
  - Verified source citations (strictly derived from retrieved chunks).
  - Contradiction check against authoritative backend policy config.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Dict, List, Optional

from config import get_settings
from services.document_service import mask_sensitive_info, process_policy_document
from services.embedding_service import embed_query, embed_texts
from services.llm_service import filter_relevant_chunks, generate_grounded_answer
from services.vector_service import (
    get_memory_store,
    mark_previous_versions_obsolete,
    search_approved_policy_chunks,
    update_policy_approval_status,
    upsert_policy_chunks,
)

# Authoritative backend policy values mirrored for read-only contradiction detection.
# Express ALWAYS remains the sole enforcement authority.
AUTHORITATIVE_POLICY_FACTS: Dict[str, int] = {
    "max_single_transfer_paise": 5_000_000,
    "max_daily_transfer_paise": 10_000_000,
}

_NUMBER_RE = re.compile(r"(\d[\d,]*)\s*paise", re.IGNORECASE)


def detect_policy_contradictions(
    chunks: List[dict], authoritative_facts: Optional[Dict[str, int]] = None
) -> List[str]:
    """Flag potential contradictions between retrieved policy text and backend config."""
    facts = authoritative_facts or AUTHORITATIVE_POLICY_FACTS
    warnings: List[str] = []

    for chunk in chunks:
        text = chunk["text"].lower()
        for sentence in re.split(r"(?<=[.!?])\s+", text):
            if "maximum single transfer" in sentence or "max single transfer" in sentence:
                for match in _NUMBER_RE.findall(sentence):
                    value = int(match.replace(",", ""))
                    if value != facts["max_single_transfer_paise"]:
                        warnings.append(
                            f"Policy {chunk['metadata']['policy_id']} "
                            f"v{chunk['metadata']['policy_version']} mentions {value} "
                            f"paise single transfer limit, which differs from "
                            f"authoritative backend limit "
                            f"{facts['max_single_transfer_paise']} paise."
                        )
            if "maximum daily" in sentence and "transfer" in sentence:
                for match in _NUMBER_RE.findall(sentence):
                    value = int(match.replace(",", ""))
                    if value != facts["max_daily_transfer_paise"]:
                        warnings.append(
                            f"Policy {chunk['metadata']['policy_id']} "
                            f"v{chunk['metadata']['policy_version']} mentions {value} "
                            f"paise daily transfer limit, which differs from "
                            f"authoritative backend limit "
                            f"{facts['max_daily_transfer_paise']} paise."
                        )

    return warnings


def ingest_policy(
    *,
    policy_id: str,
    policy_version: str,
    title: str,
    category: str,
    filename: str,
    raw_bytes: bytes,
    classification: str = "public",
    approval_status: str = "pending_review",
) -> dict:
    """Process, scan, mask, embed, and store a policy document."""
    settings = get_settings()
    processed = process_policy_document(
        policy_id=policy_id,
        policy_version=policy_version,
        title=title,
        category=category,
        filename=filename,
        raw_bytes=raw_bytes,
        classification=classification,
        approval_status=approval_status,
        max_size_bytes=settings.max_document_size_bytes,
    )

    chunks = processed["chunks"]
    if chunks:
        vectors = embed_texts([c["text"] for c in chunks])
        # Only supersede old versions when the new version is actually approved.
        if processed["approval_status"] == "approved":
            mark_previous_versions_obsolete(policy_id, keep_version=policy_version)
        upsert_policy_chunks(chunks, vectors)

    return {
        "policyId": processed["policy_id"],
        "policyVersion": processed["policy_version"],
        "safeFilename": processed["safe_filename"],
        "integrityHash": processed["integrity_hash"],
        "status": processed["approval_status"],
        "chunkCount": len(chunks),
        "suspiciousFlags": processed["suspicious_flags"],
        "redactedPiiTypes": processed["redacted_pii_types"],
    }


def set_policy_approval(policy_id: str, policy_version: str, approval_status: str) -> int:
    """Approve, flag, or quarantine a specific policy version in the vector store."""
    if approval_status == "approved":
        mark_previous_versions_obsolete(policy_id, keep_version=policy_version)
    return update_policy_approval_status(policy_id, policy_version, approval_status)


def answer_policy_question(
    *,
    question: str,
    allowed_classifications: Optional[List[str]] = None,
    authoritative_facts: Optional[Dict[str, int]] = None,
    min_score: Optional[float] = None,
) -> dict:
    """Run secure RAG query: mask PII -> retrieve approved chunks -> check evidence -> cite."""
    settings = get_settings()
    masked_question, redacted_types = mask_sensitive_info(question)
    allowed = allowed_classifications or ["public"]
    if settings.qdrant_url or min_score is not None:
        retrieved = search_approved_policy_chunks(
            query_vector=embed_query(masked_question),
            top_k=settings.rag_top_k,
            min_score=settings.rag_min_score if min_score is None else min_score,
            allowed_classifications=allowed,
        )
    else:
        retrieved = get_memory_store().list_approved_chunks(
            allowed_classifications=allowed
        )
    retrieved = filter_relevant_chunks(masked_question, retrieved)
    retrieved = retrieved[: settings.rag_top_k]

    if not retrieved:
        return {
            "reply": (
                "I do not have enough approved banking policy evidence to answer that "
                "question reliably. Please contact human support."
            ),
            "abstained": True,
            "citations": [],
            "contradictionWarnings": [],
            "redactedPiiTypes": redacted_types,
            "guardrailStatus": "sanitized" if redacted_types else "passed",
        }

    contradictions = detect_policy_contradictions(retrieved, authoritative_facts)
    reply = generate_grounded_answer(masked_question, retrieved)

    if contradictions:
        reply += (
            "\n\n[Policy Review Notice]: A potential discrepancy was detected between a "
            "retrieved policy document and authoritative backend rules. Backend rules "
            "always take precedence."
        )

    # Verified citations built STRICTLY from retrieved approved metadata.
    citations = [
        {
            "policyId": c["metadata"]["policy_id"],
            "title": c["metadata"].get("policy_title", c["metadata"]["policy_id"]),
            "section": f"v{c['metadata']['policy_version']} • p.{c['metadata']['page_number']} • {c['metadata']['chunk_id']}",
        }
        for c in retrieved
    ]

    return {
        "reply": reply,
        "abstained": False,
        "citations": citations,
        "contradictionWarnings": contradictions,
        "redactedPiiTypes": redacted_types,
        "guardrailStatus": "sanitized" if redacted_types else "passed",
    }


def load_sample_policies(directory: Optional[Path] = None) -> List[dict]:
    """Ingest all fictional sample policy TXT files as approved v1.0 policies."""
    base_dir = directory or (Path(__file__).resolve().parent.parent / "sample_policies")
    results: List[dict] = []
    if not base_dir.exists():
        return results

    for path in sorted(base_dir.glob("*.txt")):
        raw = path.read_bytes()
        title = path.stem.split("_", 1)[-1].replace("_", " ").title() + " Policy"
        results.append(
            ingest_policy(
                policy_id=path.stem,
                policy_version="1.0",
                title=title,
                category="terms",
                filename=path.name,
                raw_bytes=raw,
                classification="public",
                approval_status="approved",
            )
        )
    return results
