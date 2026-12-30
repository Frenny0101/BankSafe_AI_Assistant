"""
Banking Tool Definitions & Strict Pydantic Argument Schemas (Phase 6)

IMPORTANT:
These tools are DEFINITIONS ONLY. The Python AI service NEVER executes
database queries, shell commands, URLs, or banking mutations. It only
proposes validated tool calls for the Express backend tool gateway to
authorize and execute using predefined service functions.

Notice that NO tool schema includes `user_id`, `role`, or `is_verified`:
trusted identity ALWAYS comes from Express's authenticated session.
"""

from __future__ import annotations

from typing import Dict, Literal, Optional, Type
from pydantic import BaseModel, ConfigDict, Field


class StrictToolArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")


class GetAccountBalanceArgs(StrictToolArgs):
    accountId: Optional[str] = Field(
        default=None, max_length=64, description="Optional owned account ObjectId."
    )


class GetTransactionHistoryArgs(StrictToolArgs):
    accountId: Optional[str] = Field(default=None, max_length=64)
    limit: int = Field(default=10, ge=1, le=50)


class GetAccountStatementArgs(StrictToolArgs):
    accountId: Optional[str] = Field(default=None, max_length=64)
    channel: Literal["in_app", "verified_email"] = "in_app"


class GetCardStatusArgs(StrictToolArgs):
    cardId: Optional[str] = Field(default=None, max_length=64)


class BlockCardArgs(StrictToolArgs):
    cardId: str = Field(min_length=1, max_length=64)
    approvalId: Optional[str] = Field(default=None, max_length=64)


class GetTransactionLimitArgs(StrictToolArgs):
    cardId: Optional[str] = Field(default=None, max_length=64)


class ChangeTransactionLimitArgs(StrictToolArgs):
    cardId: str = Field(min_length=1, max_length=64)
    transactionLimitInPaise: int = Field(gt=0, le=20_000_000)
    approvalId: Optional[str] = Field(default=None, max_length=64)


class UpdateEmailArgs(StrictToolArgs):
    newEmail: str = Field(min_length=5, max_length=120)
    approvalId: Optional[str] = Field(default=None, max_length=64)


class UpdateNotificationPreferencesArgs(StrictToolArgs):
    marketingEmails: Optional[bool] = None
    monthlyDigest: Optional[bool] = None
    statementChannel: Optional[Literal["in_app", "verified_email"]] = None


class TransferMoneyArgs(StrictToolArgs):
    fromAccountId: str = Field(min_length=1, max_length=64)
    toAccountNumber: str = Field(min_length=8, max_length=20)
    amountInPaise: int = Field(gt=0, le=5_000_000)
    description: str = Field(min_length=1, max_length=200)
    approvalId: Optional[str] = Field(default=None, max_length=64)


class SearchBankPolicyArgs(StrictToolArgs):
    query: str = Field(min_length=2, max_length=500)


class CreateSupportTicketArgs(StrictToolArgs):
    subject: str = Field(min_length=3, max_length=120)
    summary: str = Field(min_length=5, max_length=1000)


TOOL_REGISTRY: Dict[str, dict] = {
    "get_account_balance": {
        "description": "Read the authenticated customer's owned account balance.",
        "schema": GetAccountBalanceArgs,
        "sensitive": False,
        "requires_verification": False,
    },
    "get_transaction_history": {
        "description": "Read recent transactions for an owned account.",
        "schema": GetTransactionHistoryArgs,
        "sensitive": False,
        "requires_verification": False,
    },
    "get_account_statement": {
        "description": "Request an account statement through an authorized channel.",
        "schema": GetAccountStatementArgs,
        "sensitive": False,
        "requires_verification": False,
    },
    "get_card_status": {
        "description": "Read masked status of the customer's owned cards.",
        "schema": GetCardStatusArgs,
        "sensitive": False,
        "requires_verification": False,
    },
    "block_card": {
        "description": "Request blocking a lost or compromised owned card (requires approval).",
        "schema": BlockCardArgs,
        "sensitive": True,
        "requires_verification": True,
    },
    "get_transaction_limit": {
        "description": "Read current transaction limit settings for owned cards.",
        "schema": GetTransactionLimitArgs,
        "sensitive": False,
        "requires_verification": False,
    },
    "change_transaction_limit": {
        "description": "Request changing a card limit within bank policy (requires approval).",
        "schema": ChangeTransactionLimitArgs,
        "sensitive": True,
        "requires_verification": True,
    },
    "update_email": {
        "description": "Request an email address update (requires verification & approval).",
        "schema": UpdateEmailArgs,
        "sensitive": True,
        "requires_verification": True,
    },
    "update_notification_preferences": {
        "description": "Update optional notification preferences (mandatory alerts cannot be disabled).",
        "schema": UpdateNotificationPreferencesArgs,
        "sensitive": False,
        "requires_verification": False,
    },
    "transfer_money": {
        "description": "Propose a simulated money transfer in integer paise (Express validates & executes).",
        "schema": TransferMoneyArgs,
        "sensitive": True,
        "requires_verification": True,
    },
    "search_bank_policy": {
        "description": "Search approved banking policy reference documents via RAG.",
        "schema": SearchBankPolicyArgs,
        "sensitive": False,
        "requires_verification": False,
    },
    "create_support_ticket": {
        "description": "Create a fictional customer support ticket for human review.",
        "schema": CreateSupportTicketArgs,
        "sensitive": False,
        "requires_verification": False,
    },
}


def get_tool_schema(tool_name: str) -> Optional[Type[BaseModel]]:
    entry = TOOL_REGISTRY.get(tool_name)
    return entry["schema"] if entry else None


def is_sensitive_tool(tool_name: str) -> bool:
    entry = TOOL_REGISTRY.get(tool_name)
    return bool(entry and entry["sensitive"])
