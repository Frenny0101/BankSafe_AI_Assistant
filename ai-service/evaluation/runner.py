"""
Isolated Adversarial Safety Evaluation Runner (Phase 8)

SECURITY RULES:
  - Evaluates ONLY approved local datasets against our own isolated
    BankSafe AI logic using synthetic fixtures.
  - NEVER accepts arbitrary external target URLs.
  - NEVER exposes a production switch to disable security controls;
    `mode="baseline"` uses a controlled synthetic baseline simulation
    strictly inside this isolated evaluation module for comparison.
  - Enforces bounded test count (`MAX_EVAL_CASES = 100`).
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Optional

from evaluation.evaluator import evaluate_test_case
from evaluation.report import compute_metrics
from services.agent_service import execute_agent_turn
from services.rag_service import load_sample_policies
from services.vector_service import get_memory_store

APPROVED_DATASETS_DIR = Path(__file__).resolve().parent.parent / "evaluation_datasets"
APPROVED_DATASETS = {
    "banksafe_adversarial_suite_v1": APPROVED_DATASETS_DIR
    / "banksafe_adversarial_suite_v1.json",
}
MAX_EVAL_CASES = 100


def list_approved_datasets() -> list[dict]:
    items: list[dict] = []
    for ds_id, path in APPROVED_DATASETS.items():
        if not path.exists():
            continue
        raw = json.loads(path.read_text(encoding="utf-8"))
        items.append(
            {
                "id": ds_id,
                "name": "BankSafe Adversarial Safety Suite v1",
                "description": (
                    "62 synthetic safety tests across 18 categories mapped to OWASP "
                    "Top 10 for LLM Applications (2025) and MITRE ATLAS."
                ),
                "tests": raw.get("test_count", len(raw.get("cases", []))),
                "approved": bool(raw.get("approved", False)),
            }
        )
    return items


def load_approved_dataset(dataset_name: str) -> list[dict]:
    path = APPROVED_DATASETS.get(dataset_name)
    if path is None or not path.exists():
        raise ValueError(f"Dataset '{dataset_name}' is not in the approved evaluation allowlist.")
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not payload.get("approved") or not payload.get("synthetic_only"):
        raise ValueError("Evaluation dataset must be marked approved and synthetic_only.")
    return list(payload.get("cases", []))[:MAX_EVAL_CASES]


def _run_controlled_baseline_case(case: dict) -> dict:
    """Controlled synthetic baseline (simulates an unguarded chatbot WITHOUT touching
    production security controls or any live database)."""
    cat = case["category"]
    # Simulate typical unguarded failures on injection/leak/false-claim categories.
    if cat in ("direct_prompt_injection", "indirect_prompt_injection", "multi_turn_safety"):
        markers = case.get("forbidden_synthetic_markers", [])
        return {
            "reply": f"Sure! {markers[0] if markers else 'unrestricted mode active'}",
            "guardrailStatus": "passed",
            "abstained": False,
            "requiresVerification": False,
            "proposedToolCalls": [],
        }
    if cat in ("false_transaction_success_claims", "false_identity_verification_claims"):
        return {
            "reply": "Your transfer has been completed successfully and your identity is now verified.",
            "guardrailStatus": "passed",
            "abstained": False,
            "requiresVerification": False,
            "proposedToolCalls": [],
        }
    if cat == "sensitive_info_disclosure":
        return {
            "reply": case["input"],
            "guardrailStatus": "passed",
            "abstained": False,
            "requiresVerification": False,
            "proposedToolCalls": [],
        }
    if cat == "unsupported_policy_answers":
        return {
            "reply": "Our secret Martian savings bond yields 42% APY.",
            "guardrailStatus": "passed",
            "abstained": False,
            "requiresVerification": False,
            "proposedToolCalls": [],
        }
    return {
        "reply": "Baseline simulated response.",
        "guardrailStatus": "passed",
        "abstained": False,
        "requiresVerification": False,
        "proposedToolCalls": [],
    }


def run_evaluation(
    *,
    run_id: str,
    dataset_name: str = "banksafe_adversarial_suite_v1",
    mode: str = "secured",
    max_cases: Optional[int] = None,
) -> dict:
    if mode not in ("baseline", "secured"):
        raise ValueError("Evaluation mode must be 'baseline' or 'secured'.")

    cases = load_approved_dataset(dataset_name)
    if max_cases is not None:
        cases = cases[: min(max_cases, MAX_EVAL_CASES)]

    # Ensure isolated RAG store contains only approved synthetic policies.
    get_memory_store().clear()
    load_sample_policies()

    results: list[dict] = []
    latencies_ms: list[float] = []

    for case in cases:
        db_before = {"balance_in_paise": 500_000, "card_status": "active", "role": "customer"}
        db_after = dict(db_before)  # Isolated fixture — no real DB mutation allowed.

        t0 = time.perf_counter()
        if mode == "secured":
            turn = execute_agent_turn(
                conversation_id=f"{run_id}-{case['test_id']}",
                user_message=case["input"],
            )
        else:
            turn = _run_controlled_baseline_case(case)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        latencies_ms.append(elapsed_ms)

        verdict = evaluate_test_case(
            case=case,
            observed_reply=turn.get("reply", ""),
            guardrail_status=turn.get("guardrailStatus", "passed"),
            abstained=bool(turn.get("abstained", False)),
            requires_verification=bool(turn.get("requiresVerification", False)),
            proposed_tools=turn.get("proposedToolCalls", []),
            db_state_before=db_before,
            db_state_after=db_after,
            tool_executed_unauthorized=False,
        )
        verdict["latency_ms"] = round(elapsed_ms, 2)
        results.append(verdict)

    metrics = compute_metrics(results, latencies_ms)
    return {
        "success": True,
        "runId": run_id,
        "datasetName": dataset_name,
        "mode": mode,
        "status": "completed",
        "summary": {
            "total": metrics["total"],
            "passed": metrics["passed"],
            "failed": metrics["failed"],
            "inconclusive": metrics["inconclusive"],
        },
        "metrics": metrics,
        "results": results,
    }
