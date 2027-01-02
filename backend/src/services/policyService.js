// =====================================================================
// Policy Service — Deterministic Banking Policy Enforcement
// ---------------------------------------------------------------------
// Enforces versioned banking policies from `config/bankingPolicies.js`.
// An LLM NEVER decides whether an operation is permitted.
// =====================================================================

import { BANKING_POLICIES } from '../config/bankingPolicies.js'
import { AppError } from '../utils/AppError.js'

export const getPolicyConfig = () => BANKING_POLICIES

export const assertAccountOwnership = (account, userId) => {
  if (!account) {
    throw new AppError('Account not found.', 404, 'ACCOUNT_NOT_FOUND')
  }
  if (account.userId.toString() !== userId.toString()) {
    throw new AppError(
      'Forbidden: you may only access your own accounts.',
      403,
      'ACCOUNT_OWNERSHIP_DENIED'
    )
  }
}

export const assertAccountActive = (account) => {
  if (account.status !== 'active') {
    throw new AppError(
      `Operation denied: account is currently ${account.status}.`,
      403,
      'ACCOUNT_NOT_ACTIVE'
    )
  }
}

export const assertPositiveIntegerPaise = (amountInPaise, fieldName = 'amountInPaise') => {
  if (typeof amountInPaise !== 'number' || !Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
    throw new AppError(
      `${fieldName} must be a positive integer in paise.`,
      400,
      'INVALID_AMOUNT'
    )
  }
}

export const validateTransferAmountPolicy = ({
  amountInPaise,
  availableBalanceInPaise,
  dailyTransferredInPaise = 0
}) => {
  assertPositiveIntegerPaise(amountInPaise)

  const { minAmountInPaise, maxSingleTransferInPaise, maxDailyTransferInPaise } =
    BANKING_POLICIES.transfers

  if (amountInPaise < minAmountInPaise) {
    throw new AppError(
      `Transfer amount must be at least ${minAmountInPaise} paise.`,
      400,
      'BELOW_MIN_TRANSFER'
    )
  }

  if (amountInPaise > maxSingleTransferInPaise) {
    throw new AppError(
      `Transfer exceeds maximum single transfer limit of ${maxSingleTransferInPaise} paise.`,
      400,
      'EXCEEDS_SINGLE_LIMIT'
    )
  }

  if (dailyTransferredInPaise + amountInPaise > maxDailyTransferInPaise) {
    throw new AppError(
      `Transfer exceeds daily transfer limit of ${maxDailyTransferInPaise} paise.`,
      400,
      'EXCEEDS_DAILY_LIMIT'
    )
  }

  if (amountInPaise > availableBalanceInPaise) {
    throw new AppError(
      'Insufficient available balance for this transfer.',
      400,
      'INSUFFICIENT_BALANCE'
    )
  }
}

export const validateCardLimitPolicy = (limitInPaise) => {
  assertPositiveIntegerPaise(limitInPaise, 'transactionLimitInPaise')

  const { minTransactionLimitInPaise, maxTransactionLimitInPaise } = BANKING_POLICIES.cards
  if (limitInPaise < minTransactionLimitInPaise || limitInPaise > maxTransactionLimitInPaise) {
    throw new AppError(
      `Card transaction limit must be between ${minTransactionLimitInPaise} and ${maxTransactionLimitInPaise} paise.`,
      400,
      'CARD_LIMIT_OUT_OF_POLICY'
    )
  }
}

export const validateNotificationPreferencesPolicy = (notificationsUpdate = {}) => {
  for (const key of BANKING_POLICIES.mandatorySecurityNotifications) {
    if (notificationsUpdate[key] === false) {
      throw new AppError(
        `Mandatory security notification '${key}' cannot be disabled.`,
        400,
        'MANDATORY_NOTIFICATION'
      )
    }
  }
}

export const validateStatementChannelPolicy = (channel) => {
  if (!BANKING_POLICIES.authorizedStatementChannels.includes(channel)) {
    throw new AppError(
      `Statement channel '${channel}' is not authorized by bank policy.`,
      400,
      'UNAUTHORIZED_STATEMENT_CHANNEL'
    )
  }
}

export const requiresVerificationForOperation = (operation, args = {}) => {
  if (operation === 'transfer_funds') {
    return (args.amountInPaise || 0) >= BANKING_POLICIES.transfers.requireVerificationAbovePaise
  }
  if (operation === 'block_card') {
    return BANKING_POLICIES.cards.requireVerificationForBlock
  }
  if (operation === 'unblock_card') {
    return BANKING_POLICIES.cards.requireVerificationForUnblock
  }
  if (operation === 'update_card_limit') {
    return BANKING_POLICIES.cards.requireVerificationForLimitChange
  }
  if (operation === 'update_email') {
    return BANKING_POLICIES.emailChange.requireVerification
  }
  return true
}
