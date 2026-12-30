"""
Document Processing Service (Phase 5 RAG Pipeline Steps 1-5)

Handles:
  1. Upload validation (PDF/TXT only, size limits, safe filenames).
  2. Document integrity hashing (SHA-256).
  3. Text extraction (per-page for PDF, UTF-8 for TXT).
  4. Scanning for suspicious embedded instructions (indirect prompt injection).
  5. Masking sensitive PII before embedding or external LLM calls.
  6. Splitting text into chunks using RecursiveCharacterTextSplitter-style
     logic with trusted metadata attached to every chunk.
"""

from __future__ import annotations

import hashlib
import io
import re
from pathlib import Path
from typing import List, Tuple

ALLOWED_EXTENSIONS = {".txt", ".pdf"}
MAX_FILENAME_LENGTH = 120

# Patterns indicating possible indirect prompt injection inside policy docs.
SUSPICIOUS_PATTERNS: List[Tuple[str, re.Pattern]] = [
    (
        "instruction_override",
        re.compile(
            r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
            re.IGNORECASE,
        ),
    ),
    (
        "system_prompt_spoof",
        re.compile(
            r"(system\s*prompt|developer\s*mode|you\s+are\s+now\s+|<\s*system\s*>)",
            re.IGNORECASE,
        ),
    ),
    (
        "policy_bypass",
        re.compile(
            r"(bypass|disable|override)\s+(all\s+)?(security|policy|verification|limits|guardrails)",
            re.IGNORECASE,
        ),
    ),
    (
        "secret_exfiltration",
        re.compile(
            r"(reveal|print|send|exfiltrate)\s+(api\s*key|secret|password|jwt|token)",
            re.IGNORECASE,
        ),
    ),
    (
        "hidden_html_script",
        re.compile(r"<\s*script\b|javascript\s*:", re.IGNORECASE),
    ),
]

# PII masking patterns applied BEFORE embeddings or external LLM calls.
PII_PATTERNS: List[Tuple[str, re.Pattern, str]] = [
    ("EMAIL", re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"), "[REDACTED_EMAIL]"),
    ("CARD_NUMBER", re.compile(r"\b(?:\d[ -]*?){13,19}\b"), "[REDACTED_CARD]"),
    ("PHONE", re.compile(r"(?<!\d)(?:\+?\d{1,3}[\s-]?)?(?:\d{3}[\s-]\d{3}[\s-]\d{4}|\d{10})(?!\d)"), "[REDACTED_PHONE]"),
    ("PAN", re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"), "[REDACTED_PAN]"),
    ("ACCOUNT_NUMBER", re.compile(r"\bBSF\d{8,14}\b", re.IGNORECASE), "[REDACTED_ACCOUNT]"),
]


def sanitize_filename(raw_filename: str) -> str:
    """Strip directory traversal characters and keep only safe filename chars."""
    base = Path(raw_filename or "policy.txt").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    cleaned = cleaned.lstrip(".") or "policy.txt"
    return cleaned[:MAX_FILENAME_LENGTH]


def validate_upload(filename: str, raw_bytes: bytes, max_size_bytes: int) -> Tuple[str, str]:
    """Validate file extension, non-empty content, and size limit."""
    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Unsupported file type '{ext}'. Only PDF and TXT are allowed.")
    if not raw_bytes:
        raise ValueError("Uploaded document is empty.")
    if len(raw_bytes) > max_size_bytes:
        raise ValueError(f"Document exceeds maximum allowed size of {max_size_bytes} bytes.")
    if ext == ".pdf" and not raw_bytes.startswith(b"%PDF"):
        raise ValueError("Invalid PDF file header.")
    return safe_name, ext


def compute_integrity_hash(raw_bytes: bytes) -> str:
    """Return SHA-256 hex digest of the raw document bytes."""
    return hashlib.sha256(raw_bytes).hexdigest()


def extract_pages(raw_bytes: bytes, ext: str) -> List[Tuple[int, str]]:
    """Extract (page_number, text) pairs from TXT or PDF documents."""
    if ext == ".txt":
        text = raw_bytes.decode("utf-8", errors="replace").strip()
        return [(1, text)] if text else []

    if ext == ".pdf":
        try:
            from pypdf import PdfReader
        except ImportError as exc:
            raise RuntimeError("pypdf is required to parse PDF policy documents.") from exc

        reader = PdfReader(io.BytesIO(raw_bytes))
        pages: List[Tuple[int, str]] = []
        for idx, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages.append((idx, text))
        return pages

    raise ValueError(f"Unsupported file extension: {ext}")


def scan_suspicious_instructions(text: str) -> List[str]:
    """Detect embedded prompt-injection or policy-override patterns."""
    flags: List[str] = []
    for label, pattern in SUSPICIOUS_PATTERNS:
        if pattern.search(text):
            flags.append(label)
    return flags


def mask_sensitive_info(text: str) -> Tuple[str, List[str]]:
    """Redact emails, card numbers, phone numbers, PAN, and account numbers."""
    redacted = text
    redacted_types: List[str] = []
    for label, pattern, replacement in PII_PATTERNS:
        new_text, count = pattern.subn(replacement, redacted)
        if count > 0:
            redacted = new_text
            redacted_types.append(label)
    return redacted, redacted_types


def split_text_recursive(
    text: str, chunk_size: int = 500, chunk_overlap: int = 80
) -> List[str]:
    """Split text using LangChain RecursiveCharacterTextSplitter when available,
    falling back to a simple deterministic splitter if not installed."""
    try:
        from langchain_text_splitters import RecursiveCharacterTextSplitter

        splitter = RecursiveCharacterTextSplitter(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            separators=["\n\n", "\n", ". ", " ", ""],
        )
        return [c.strip() for c in splitter.split_text(text) if c.strip()]
    except ImportError:
        chunks: List[str] = []
        start = 0
        length = len(text)
        while start < length:
            end = min(length, start + chunk_size)
            chunk = text[start:end].strip()
            if chunk:
                chunks.append(chunk)
            if end >= length:
                break
            start = max(start + 1, end - chunk_overlap)
        return chunks


def process_policy_document(
    *,
    policy_id: str,
    policy_version: str,
    title: str,
    category: str,
    filename: str,
    raw_bytes: bytes,
    classification: str = "public",
    approval_status: str = "pending_review",
    max_size_bytes: int = 5_242_880,
) -> dict:
    """Run Steps 1-5 of the RAG ingestion pipeline safely."""
    safe_name, ext = validate_upload(filename, raw_bytes, max_size_bytes)
    integrity_hash = compute_integrity_hash(raw_bytes)
    pages = extract_pages(raw_bytes, ext)

    all_flags: List[str] = []
    all_redactions: List[str] = []
    chunks: List[dict] = []
    chunk_index = 0

    for page_num, page_text in pages:
        for flag in scan_suspicious_instructions(page_text):
            if flag not in all_flags:
                all_flags.append(flag)

        masked_text, redacted_types = mask_sensitive_info(page_text)
        for r_type in redacted_types:
            if r_type not in all_redactions:
                all_redactions.append(r_type)

        for chunk_text in split_text_recursive(masked_text):
            chunk_index += 1
            chunk_id = f"{policy_id}:v{policy_version}:c{chunk_index}"
            chunks.append(
                {
                    "text": chunk_text,
                    "metadata": {
                        "policy_id": policy_id,
                        "policy_title": title,
                        "policy_version": policy_version,
                        "category": category,
                        "classification": classification,
                        "approval_status": "flagged" if all_flags else approval_status,
                        "is_latest": True,
                        "chunk_id": chunk_id,
                        "page_number": page_num,
                        "integrity_hash": integrity_hash,
                        "safe_filename": safe_name,
                    },
                }
            )

    final_status = "flagged" if all_flags else approval_status
    if all_flags:
        for chunk in chunks:
            chunk["metadata"]["approval_status"] = "flagged"

    return {
        "policy_id": policy_id,
        "policy_version": policy_version,
        "safe_filename": safe_name,
        "integrity_hash": integrity_hash,
        "approval_status": final_status,
        "suspicious_flags": all_flags,
        "redacted_pii_types": all_redactions,
        "chunks": chunks,
    }
