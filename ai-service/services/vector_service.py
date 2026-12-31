"""
Vector Store Service (Phase 5 RAG Pipeline Steps 7-8)

Supports Qdrant Cloud (no Docker required) when `QDRANT_URL` is configured,
with an in-memory filtered store fallback for offline development and pytest.

MANDATORY SECURITY FILTERING:
Every retrieval enforces:
  - approval_status == "approved"
  - is_latest == True
  - classification in allowed_classifications
Quarantined, flagged, obsolete, pending, or unauthorized policy chunks
are NEVER returned by `search_approved_chunks`.
"""

from __future__ import annotations

import math
from typing import List, Optional

from config import get_settings


def _cosine_similarity(a: List[float], b: List[float]) -> float:
    if len(a) != len(b) or not a:
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


class InMemoryPolicyVectorStore:
    """Thread-safe-enough educational fallback mirroring Qdrant metadata filters."""

    def __init__(self) -> None:
        self._points: List[dict] = []

    def clear(self) -> None:
        self._points.clear()

    def mark_previous_versions_obsolete(self, policy_id: str, keep_version: str) -> int:
        updated = 0
        for point in self._points:
            meta = point["metadata"]
            if meta.get("policy_id") == policy_id and meta.get("policy_version") != keep_version:
                if meta.get("is_latest"):
                    meta["is_latest"] = False
                    updated += 1
        return updated

    def update_policy_approval_status(self, policy_id: str, policy_version: str, new_status: str) -> int:
        updated = 0
        for point in self._points:
            meta = point["metadata"]
            if (
                meta.get("policy_id") == policy_id
                and meta.get("policy_version") == policy_version
            ):
                meta["approval_status"] = new_status
                updated += 1
        return updated

    def upsert_chunks(self, chunks: List[dict], vectors: List[List[float]]) -> int:
        if len(chunks) != len(vectors):
            raise ValueError("chunks and vectors length mismatch")

        existing_by_id = {p["metadata"]["chunk_id"]: idx for idx, p in enumerate(self._points)}
        for chunk, vector in zip(chunks, vectors):
            record = {
                "text": chunk["text"],
                "metadata": dict(chunk["metadata"]),
                "vector": vector,
            }
            cid = record["metadata"]["chunk_id"]
            if cid in existing_by_id:
                self._points[existing_by_id[cid]] = record
            else:
                self._points.append(record)
        return len(chunks)

    @staticmethod
    def _is_approved_for(
        metadata: dict, allowed_classifications: set[str]
    ) -> bool:
        return (
            metadata.get("approval_status") == "approved"
            and metadata.get("is_latest") is True
            and metadata.get("classification") in allowed_classifications
        )

    def list_approved_chunks(
        self, allowed_classifications: Optional[List[str]] = None
    ) -> List[dict]:
        """List all approved local chunks while enforcing mandatory metadata filters."""
        allowed = set(allowed_classifications or ["public"])
        return [
            {"text": point["text"], "metadata": dict(point["metadata"]), "score": 0.0}
            for point in self._points
            if self._is_approved_for(point["metadata"], allowed)
        ]

    def search_approved_chunks(
        self,
        query_vector: List[float],
        top_k: int = 4,
        min_score: float = 0.15,
        allowed_classifications: Optional[List[str]] = None,
    ) -> List[dict]:
        allowed = set(allowed_classifications or ["public"])
        scored: List[dict] = []

        for point in self._points:
            meta = point["metadata"]
            # Mandatory metadata filters — NEVER bypass!
            if not self._is_approved_for(meta, allowed):
                continue

            score = _cosine_similarity(query_vector, point["vector"])
            if score >= min_score:
                scored.append(
                    {
                        "text": point["text"],
                        "metadata": dict(meta),
                        "score": round(score, 4),
                    }
                )

        scored.sort(key=lambda item: item["score"], reverse=True)
        return scored[:top_k]


_memory_store = InMemoryPolicyVectorStore()


def get_memory_store() -> InMemoryPolicyVectorStore:
    return _memory_store


def _get_qdrant_client():
    settings = get_settings()
    if not settings.qdrant_url:
        return None
    try:
        from qdrant_client import QdrantClient

        return QdrantClient(
            url=settings.qdrant_url,
            api_key=settings.qdrant_api_key or None,
        )
    except ImportError:
        return None


def upsert_policy_chunks(chunks: List[dict], vectors: List[List[float]]) -> int:
    """Store chunk vectors + trusted metadata in Qdrant Cloud (or in-memory fallback)."""
    settings = get_settings()
    client = _get_qdrant_client()

    if client is not None and vectors:
        from qdrant_client.models import Distance, PointStruct, VectorParams

        collections = {c.name for c in client.get_collections().collections}
        if settings.qdrant_collection not in collections:
            client.create_collection(
                collection_name=settings.qdrant_collection,
                vectors_config=VectorParams(size=len(vectors[0]), distance=Distance.COSINE),
            )

        points = [
            PointStruct(
                id=abs(hash(chunk["metadata"]["chunk_id"])) % (2**63),
                vector=vec,
                payload={"text": chunk["text"], **chunk["metadata"]},
            )
            for chunk, vec in zip(chunks, vectors)
        ]
        client.upsert(collection_name=settings.qdrant_collection, points=points)
        return len(points)

    return _memory_store.upsert_chunks(chunks, vectors)


def mark_previous_versions_obsolete(policy_id: str, keep_version: str) -> int:
    """Mark older versions of a policy as obsolete so they are never retrieved."""
    return _memory_store.mark_previous_versions_obsolete(policy_id, keep_version)


def update_policy_approval_status(policy_id: str, policy_version: str, new_status: str) -> int:
    """Update approval status for a policy version (approved / flagged / quarantined)."""
    return _memory_store.update_policy_approval_status(policy_id, policy_version, new_status)


def search_approved_policy_chunks(
    query_vector: List[float],
    top_k: int = 4,
    min_score: float = 0.15,
    allowed_classifications: Optional[List[str]] = None,
) -> List[dict]:
    """Retrieve ONLY approved, latest, authorized policy chunks."""
    settings = get_settings()
    allowed = allowed_classifications or ["public"]
    client = _get_qdrant_client()

    if client is not None:
        from qdrant_client.models import FieldCondition, Filter, MatchAny, MatchValue

        mandatory_filter = Filter(
            must=[
                FieldCondition(key="approval_status", match=MatchValue(value="approved")),
                FieldCondition(key="is_latest", match=MatchValue(value=True)),
                FieldCondition(key="classification", match=MatchAny(any=allowed)),
            ]
        )
        results = client.search(
            collection_name=settings.qdrant_collection,
            query_vector=query_vector,
            query_filter=mandatory_filter,
            limit=top_k,
            score_threshold=min_score,
        )
        return [
            {
                "text": hit.payload.get("text", ""),
                "metadata": {k: v for k, v in hit.payload.items() if k != "text"},
                "score": round(float(hit.score), 4),
            }
            for hit in results
        ]

    return _memory_store.search_approved_chunks(
        query_vector=query_vector,
        top_k=top_k,
        min_score=min_score,
        allowed_classifications=allowed,
    )
