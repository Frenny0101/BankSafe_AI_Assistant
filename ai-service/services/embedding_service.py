"""
Embedding Service (Phase 5 RAG Pipeline Step 6)

Uses Google Gemini Embeddings when `GEMINI_API_KEY` is configured.
Falls back to a deterministic local bag-of-tokens hash vector so unit tests
and offline local development work without Docker or paid API keys.
"""

from __future__ import annotations

import hashlib
import math
import re
from typing import List

from config import get_settings

LOCAL_VECTOR_DIM = 128
_TOKEN_RE = re.compile(r"[a-z0-9]+")


def _local_deterministic_embed(text: str, dim: int = LOCAL_VECTOR_DIM) -> List[float]:
    """Simple normalized hashing-trick embedding for offline/test mode."""
    vec = [0.0] * dim
    tokens = _TOKEN_RE.findall(text.lower())
    if not tokens:
        return vec

    for token in tokens:
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "big") % dim
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        vec[idx] += sign

    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [v / norm for v in vec]
    return vec


def embed_texts(texts: List[str]) -> List[List[float]]:
    """Generate embeddings for a list of policy chunks."""
    settings = get_settings()
    if settings.gemini_api_key:
        try:
            from langchain_google_genai import GoogleGenerativeAIEmbeddings

            model = GoogleGenerativeAIEmbeddings(
                model=settings.gemini_embedding_model,
                google_api_key=settings.gemini_api_key,
            )
            return model.embed_documents(texts)
        except Exception:
            # Fail safely to local deterministic embeddings only in non-prod fallback.
            if settings.environment.lower() == "production":
                raise
    return [_local_deterministic_embed(t) for t in texts]


def embed_query(query: str) -> List[float]:
    """Generate an embedding for a single user question."""
    settings = get_settings()
    if settings.gemini_api_key:
        try:
            from langchain_google_genai import GoogleGenerativeAIEmbeddings

            model = GoogleGenerativeAIEmbeddings(
                model=settings.gemini_embedding_model,
                google_api_key=settings.gemini_api_key,
            )
            return model.embed_query(query)
        except Exception:
            if settings.environment.lower() == "production":
                raise
    return _local_deterministic_embed(query)
