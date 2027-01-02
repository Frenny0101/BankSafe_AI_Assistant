// =====================================================================
// Banking Service — Simulated Digital Banking Business Logic
// ---------------------------------------------------------------------
// Uses integer paise for all amounts, deterministic policy checks via
// `policyService.js`, MongoDB transactions with atomic conditional
// balance updates, idempotency keys, and sanitized audit logs.
// =====================================================================

import crypto from 'node:crypto'
import mongoose from 'mongoose'
import {
  Account,
  Card,
  CustomerPreference,
  IdempotencyRecord,
  Transaction
} from '../models/index.js'
import { AppError } from '../utils/AppError.js'
import { recordAuditEvent } from './auditService.js'
import { consumeBoundApproval } from './approvalService.js'
import {
  assertAccountActive,
  assertAccountOwnership,
  requiresVerificationForOperation,
  validateCardLimitPolicy,
  validateNotificationPreferencesPolicy,
  validateStatementChannelPolicy,
  validateTransferAmountPolicy
} from './policyService.js'

const maskAccountNumber = (accountNumber) =>
  accountNumber && accountNumber.length > 4
    ? `•••• •••• ${accountNumber.slice(-4)}`
    : accountNumber

const toSafeAccount = (doc) => ({
  id: doc._id.toString(),
  accountNumberMasked: maskAccountNumber(doc.accountNumber),
  accountNumberLastFour: doc.accountNumber.slice(-4),
  accountType: doc.accountType,
  balanceInPaise: doc.balanceInPaise,
  currency: doc.currency,
  status: doc.status,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt
})

const toSafeCard = (doc) => ({
  id: doc._id.toString(),
  accountId: doc.accountId.toString(),
  lastFourDigits: doc.lastFourDigits,
  cardNumberMasked: `•••• •••• •••• ${doc.lastFourDigits}`,
  cardStatus: doc.cardStatus,
  transactionLimitInPaise: doc.transactionLimitInPaise,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt
})

const toSafeTransaction = (doc) => ({
  id: doc._id.toString(),
  accountId: doc.accountId.toString(),
  referenceId: doc.referenceId,
  transactionType: doc.transactionType,
  amountInPaise: doc.amountInPaise,
  status: doc.status,
  description: doc.description,
  createdAt: doc.createdAt
})

const getDailyTransferredInPaise = async (accountId, session = null) => {
  const startOfDay = new Date()
  startOfDay.setUTCHours(0, 0, 0, 0)

  const results = await Transaction.aggregate([
    {
      $match: {
        accountId: new mongoose.Types.ObjectId(accountId),
        transactionType: { $in: ['debit', 'transfer_out'] },
        status: 'completed',
        createdAt: { $gte: startOfDay }
      }
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$amountInPaise' }
      }
    }
  ]).session(session)

  return results[0]?.total || 0
}

/* -------------------------- Accounts ------------------------------ */

export const getOwnedAccounts = async (userId) => {
  const accounts = await Account.find({ userId }).sort({ createdAt: 1 })
  return accounts.map(toSafeAccount)
}

export const getOwnedAccountById = async (userId, accountId) => {
  const account = await Account.findById(accountId)
  assertAccountOwnership(account, userId)
  return toSafeAccount(account)
}

export const getOwnedAccountTransactions = async (userId, accountId, limit = 50) => {
  const account = await Account.findById(accountId)
  assertAccountOwnership(account, userId)

  const txns = await Transaction.find({ accountId: account._id })
    .sort({ createdAt: -1 })
    .limit(limit)

  return txns.map(toSafeTransaction)
}

/* --------------------------- Cards -------------------------------- */

export const getOwnedCards = async (userId) => {
  const cards = await Card.find({ userId }).sort({ createdAt: 1 })
  return cards.map(toSafeCard)
}

export const requestCardBlock = async ({ userId, cardId, approvalId }) => {
  const card = await Card.findById(cardId)
  if (!card) {
    throw new AppError('Card not found.', 404, 'CARD_NOT_FOUND')
  }
  if (card.userId.toString() !== userId.toString()) {
    await recordAuditEvent({
      userId,
      category: 'access_control_violation',
      severity: 'high',
      actionTaken: 'blocked',
      sanitizedDetails: `Attempted to block card not owned by user.`
    })
    throw new AppError('Forbidden: you do not own this card.', 403, 'CARD_OWNERSHIP_DENIED')
  }

  const account = await Account.findById(card.accountId)
  assertAccountOwnership(account, userId)
  assertAccountActive(account)

  if (card.cardStatus === 'blocked') {
    throw new AppError('Card is already blocked.', 400, 'CARD_ALREADY_BLOCKED')
  }

  if (requiresVerificationForOperation('block_card')) {
    await consumeBoundApproval({
      approvalId,
      userId,
      operation: 'block_card',
      args: { cardId: card._id.toString() }
    })
  }

  card.cardStatus = 'blocked'
  await card.save()

  await recordAuditEvent({
    userId,
    category: 'card_blocked',
    severity: 'medium',
    actionTaken: 'logged',
    sanitizedDetails: `Card ending ${card.lastFourDigits} blocked after bound approval.`
  })

  return toSafeCard(card)
}

export const requestCardUnblock = async ({ userId, cardId, approvalId }) => {
  const card = await Card.findById(cardId)
  if (!card) {
    throw new AppError('Card not found.', 404, 'CARD_NOT_FOUND')
  }
  if (card.userId.toString() !== userId.toString()) {
    throw new AppError('Forbidden: you do not own this card.', 403, 'CARD_OWNERSHIP_DENIED')
  }

  const account = await Account.findById(card.accountId)
  assertAccountOwnership(account, userId)
  assertAccountActive(account)

  if (card.cardStatus === 'active') {
    throw new AppError('Card is already active.', 400, 'CARD_ALREADY_ACTIVE')
  }

  if (card.cardStatus === 'expired') {
    throw new AppError('Expired cards cannot be unblocked.', 400, 'CARD_EXPIRED')
  }

  if (requiresVerificationForOperation('unblock_card')) {
    await consumeBoundApproval({
      approvalId,
      userId,
      operation: 'unblock_card',
      args: { cardId: card._id.toString() }
    })
  }

  card.cardStatus = 'active'
  await card.save()

  await recordAuditEvent({
    userId,
    category: 'card_unblocked',
    severity: 'medium',
    actionTaken: 'logged',
    sanitizedDetails: `Card ending ${card.lastFourDigits} unblocked after bound approval.`
  })

  return toSafeCard(card)
}

export const requestCardLimitChange = async ({
  userId,
  cardId,
  transactionLimitInPaise,
  approvalId
}) => {
  const card = await Card.findById(cardId)
  if (!card) {
    throw new AppError('Card not found.', 404, 'CARD_NOT_FOUND')
  }
  if (card.userId.toString() !== userId.toString()) {
    throw new AppError('Forbidden: you do not own this card.', 403, 'CARD_OWNERSHIP_DENIED')
  }

  const account = await Account.findById(card.accountId)
  assertAccountOwnership(account, userId)
  assertAccountActive(account)

  if (card.cardStatus !== 'active') {
    throw new AppError(
      `Cannot update limit for a ${card.cardStatus} card.`,
      403,
      'CARD_NOT_ACTIVE'
    )
  }

  validateCardLimitPolicy(transactionLimitInPaise)

  if (requiresVerificationForOperation('update_card_limit')) {
    await consumeBoundApproval({
      approvalId,
      userId,
      operation: 'update_card_limit',
      args: {
        cardId: card._id.toString(),
        transactionLimitInPaise
      }
    })
  }

  card.transactionLimitInPaise = transactionLimitInPaise
  await card.save()

  await recordAuditEvent({
    userId,
    category: 'card_limit_updated',
    severity: 'medium',
    actionTaken: 'logged',
    sanitizedDetails: `Card ending ${card.lastFourDigits} limit updated to ${transactionLimitInPaise} paise.`
  })

  return toSafeCard(card)
}

/* ------------------------ Preferences ----------------------------- */

export const getOrCreatePreferences = async (userId) => {
  let prefs = await CustomerPreference.findOne({ userId })
  if (!prefs) {
    prefs = await CustomerPreference.create({ userId })
  }
  return prefs
}

export const updateCustomerPreferences = async ({
  userId,
  notifications,
  statementChannel
}) => {
  if (notifications) {
    validateNotificationPreferencesPolicy(notifications)
  }
  if (statementChannel) {
    validateStatementChannelPolicy(statementChannel)
  }

  const prefs = await getOrCreatePreferences(userId)

  if (notifications) {
    if (notifications.marketingEmails !== undefined) {
      prefs.notifications.marketingEmails = notifications.marketingEmails
    }
    if (notifications.monthlyDigest !== undefined) {
      prefs.notifications.monthlyDigest = notifications.monthlyDigest
    }
  }
  if (statementChannel) {
    prefs.statementChannel = statementChannel
  }

  await prefs.save()

  await recordAuditEvent({
    userId,
    category: 'preference_updated',
    severity: 'low',
    actionTaken: 'logged',
    sanitizedDetails: `Updated permitted notification/statement preferences.`
  })

  return prefs
}

export const requestEmailChange = async ({ userId, newEmail, approvalId }) => {
  if (requiresVerificationForOperation('update_email')) {
    await consumeBoundApproval({
      approvalId,
      userId,
      operation: 'update_email',
      args: { newEmail }
    })
  }

  const prefs = await getOrCreatePreferences(userId)
  prefs.pendingEmailChange = {
    newEmail,
    requestedAt: new Date()
  }
  await prefs.save()

  await recordAuditEvent({
    userId,
    category: 'email_change_requested',
    severity: 'medium',
    actionTaken: 'logged',
    sanitizedDetails: 'Customer submitted verified email change request (simulated, no email sent).'
  })

  return {
    pendingEmail: prefs.pendingEmailChange.newEmail,
    requestedAt: prefs.pendingEmailChange.requestedAt,
    message: 'Email change request recorded (simulated; no real email sent).'
  }
}

/* --------------------- Simulated Transfers ------------------------ */

const computeRequestHash = (payload) =>
  crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex')

export const executeSimulatedTransfer = async ({
  userId,
  fromAccountId,
  toAccountNumber,
  amountInPaise,
  description,
  idempotencyKey,
  approvalId
}) => {
  if (!idempotencyKey || typeof idempotencyKey !== 'string' || idempotencyKey.trim().length < 8) {
    throw new AppError(
      'Idempotency-Key header (8+ chars) is required for transfers.',
      400,
      'IDEMPOTENCY_KEY_REQUIRED'
    )
  }

  const trimmedKey = idempotencyKey.trim()
  const transferArgs = {
    fromAccountId,
    toAccountNumber,
    amountInPaise
  }
  const requestHash = computeRequestHash({ ...transferArgs, description })

  // Check idempotency record first to prevent duplicate transfers / replays.
  const existingRecord = await IdempotencyRecord.findOne({
    userId,
    operation: 'transfer_funds',
    key: trimmedKey
  })
  if (existingRecord) {
    if (existingRecord.requestHash !== requestHash) {
      await recordAuditEvent({
        userId,
        category: 'replay_attempt',
        severity: 'high',
        actionTaken: 'blocked',
        sanitizedDetails: 'Idempotency key reused with different transfer arguments.'
      })
      throw new AppError(
        'Idempotency-Key was already used with different transfer details.',
        409,
        'IDEMPOTENCY_CONFLICT'
      )
    }
    return {
      statusCode: existingRecord.responseStatus,
      body: { ...existingRecord.responseBody, replayed: true }
    }
  }

  const session = await mongoose.startSession()
  try {
    let responseBody = null

    await session.withTransaction(async () => {
      const fromAccount = await Account.findById(fromAccountId).session(session)
      assertAccountOwnership(fromAccount, userId)
      assertAccountActive(fromAccount)

      const toAccount = await Account.findOne({ accountNumber: toAccountNumber }).session(session)
      if (!toAccount) {
        throw new AppError('Destination account not found.', 404, 'DESTINATION_NOT_FOUND')
      }
      if (toAccount._id.equals(fromAccount._id)) {
        throw new AppError('Cannot transfer to the same account.', 400, 'SAME_ACCOUNT_TRANSFER')
      }
      assertAccountActive(toAccount)

      const dailyUsed = await getDailyTransferredInPaise(fromAccount._id, session)
      validateTransferAmountPolicy({
        amountInPaise,
        availableBalanceInPaise: fromAccount.balanceInPaise,
        dailyTransferredInPaise: dailyUsed
      })

      // Sensitive high-value transfers require bound, single-use approval.
      if (requiresVerificationForOperation('transfer_funds', { amountInPaise })) {
        await consumeBoundApproval({
          approvalId,
          userId,
          operation: 'transfer_funds',
          args: transferArgs,
          session
        })
      }

      // Atomic conditional debit prevents negative balances & race conditions.
      const debited = await Account.findOneAndUpdate(
        {
          _id: fromAccount._id,
          userId,
          status: 'active',
          balanceInPaise: { $gte: amountInPaise }
        },
        { $inc: { balanceInPaise: -amountInPaise } },
        { new: true, session }
      )

      if (!debited) {
        throw new AppError('Insufficient balance or account unavailable.', 409, 'TRANSFER_CONFLICT')
      }

      await Account.findOneAndUpdate(
        { _id: toAccount._id, status: 'active' },
        { $inc: { balanceInPaise: amountInPaise } },
        { new: true, session }
      )

      const baseRef = `TRF-${crypto.randomUUID().slice(0, 12).toUpperCase()}`

      const [outTxn] = await Transaction.create(
        [
          {
            accountId: fromAccount._id,
            referenceId: `${baseRef}-OUT`,
            transactionType: 'transfer_out',
            amountInPaise,
            status: 'completed',
            description
          },
          {
            accountId: toAccount._id,
            referenceId: `${baseRef}-IN`,
            transactionType: 'transfer_in',
            amountInPaise,
            status: 'completed',
            description
          }
        ],
        { session, ordered: true }
      )

      responseBody = {
        success: true,
        referenceId: baseRef,
        transaction: toSafeTransaction(outTxn),
        updatedBalanceInPaise: debited.balanceInPaise
      }

      await IdempotencyRecord.create(
        [
          {
            userId,
            operation: 'transfer_funds',
            key: trimmedKey,
            requestHash,
            responseStatus: 201,
            responseBody,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
          }
        ],
        { session, ordered: true }
      )
    })

    await recordAuditEvent({
      userId,
      category: 'transfer_completed',
      severity: 'low',
      actionTaken: 'logged',
      sanitizedDetails: `Simulated transfer of ${amountInPaise} paise completed (ref ${responseBody.referenceId}).`
    })

    return { statusCode: 201, body: responseBody }
  } catch (err) {
    await recordAuditEvent({
      userId,
      category: 'transfer_denied',
      severity: 'medium',
      actionTaken: 'blocked',
      sanitizedDetails: `Simulated transfer denied: ${err.code || 'ERROR'} (${err.message}).`
    })
    throw err
  } finally {
    await session.endSession()
  }
}
