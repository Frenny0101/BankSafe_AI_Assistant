// =====================================================================
// Operation Approval Service — Bound, Short-Lived, Single-Use Approvals
// ---------------------------------------------------------------------
// Every approval is cryptographically bound (SHA-256) to:
//   • the authenticated `userId`
//   • the exact `operation` name
//   • the exact canonicalized `arguments` object
//
// If ANY argument changes (e.g. transfer amount or destination), the
// hash no longer matches and the approval is rejected & invalidated.
// Approvals are atomically marked `consumed` on first use.
// =====================================================================

import crypto from 'node:crypto'
import { BANKING_POLICIES } from '../config/bankingPolicies.js'
import { OperationApproval } from '../models/OperationApproval.js'
import { AppError } from '../utils/AppError.js'
import { recordAuditEvent } from './auditService.js'
import { assertVerifiedSession } from './verificationService.js'

const canonicalize = (value) => {
  if (value === null || typeof value !== 'object') {
    return value
  }
  if (Array.isArray(value)) {
    return value.map(canonicalize)
  }
  const sorted = {}
  for (const key of Object.keys(value).sort()) {
    if (value[key] !== undefined) {
      sorted[key] = canonicalize(value[key])
    }
  }
  return sorted
}

export const computeArgumentsHash = (args = {}) => {
  const canonicalJson = JSON.stringify(canonicalize(args))
  return crypto.createHash('sha256').update(canonicalJson).digest('hex')
}

export const createOperationApproval = async ({
  userId,
  operation,
  args,
  verificationSessionId
}) => {
  if (!BANKING_POLICIES.sensitiveOperations.includes(operation)) {
    throw new AppError('Unsupported approval operation.', 400, 'INVALID_OPERATION')
  }

  // Must prove independent verification BEFORE creating an approved binding.
  await assertVerifiedSession({ userId, sessionId: verificationSessionId })

  const argumentsHash = computeArgumentsHash(args)
  const expiresAt = new Date(Date.now() + BANKING_POLICIES.approvalTtlSeconds * 1000)

  const approval = await OperationApproval.create({
    userId,
    operation,
    argumentsHash,
    status: 'approved',
    expiresAt,
    consumedAt: null
  })

  await recordAuditEvent({
    userId,
    category: 'approval_event',
    severity: 'low',
    actionTaken: 'logged',
    sanitizedDetails: `Created single-use approval ${approval._id.toString()} for ${operation}.`
  })

  return {
    approvalId: approval._id.toString(),
    operation: approval.operation,
    status: approval.status,
    expiresAt: approval.expiresAt
  }
}

export const consumeBoundApproval = async ({
  approvalId,
  userId,
  operation,
  args,
  session = null
}) => {
  if (!approvalId) {
    await recordAuditEvent({
      userId,
      category: 'approval_event',
      severity: 'medium',
      actionTaken: 'blocked',
      sanitizedDetails: `Missing approvalId for sensitive operation ${operation}.`
    })
    throw new AppError(
      'Operation approval is required for this sensitive action.',
      403,
      'APPROVAL_REQUIRED'
    )
  }

  const approval = await OperationApproval.findById(approvalId).session(session)
  if (!approval) {
    throw new AppError('Operation approval not found.', 403, 'APPROVAL_NOT_FOUND')
  }

  if (approval.userId.toString() !== userId.toString()) {
    await recordAuditEvent({
      userId,
      category: 'access_control_violation',
      severity: 'critical',
      actionTaken: 'blocked',
      sanitizedDetails: `User attempted to use another user's approval ${approvalId}.`
    })
    throw new AppError('Approval does not belong to you.', 403, 'APPROVAL_OWNER_MISMATCH')
  }

  if (approval.operation !== operation) {
    await recordAuditEvent({
      userId,
      category: 'approval_event',
      severity: 'high',
      actionTaken: 'blocked',
      sanitizedDetails: `Approval ${approvalId} operation mismatch (expected ${approval.operation}, got ${operation}).`
    })
    throw new AppError('Approval is not valid for this operation.', 403, 'APPROVAL_OPERATION_MISMATCH')
  }

  if (approval.expiresAt.getTime() <= Date.now()) {
    approval.status = 'expired'
    await approval.save({ session })
    throw new AppError('Operation approval has expired.', 403, 'APPROVAL_EXPIRED')
  }

  if (approval.status !== 'approved' || approval.consumedAt) {
    throw new AppError(
      'Operation approval has already been used or invalidated.',
      403,
      'APPROVAL_ALREADY_USED'
    )
  }

  const expectedHash = computeArgumentsHash(args)
  if (approval.argumentsHash !== expectedHash) {
    // Invalidate immediately if arguments were tampered with.
    approval.status = 'rejected'
    await approval.save({ session })

    await recordAuditEvent({
      userId,
      category: 'approval_event',
      severity: 'critical',
      actionTaken: 'blocked',
      sanitizedDetails: `Approval ${approvalId} invalidated due to changed arguments for ${operation}.`
    })

    throw new AppError(
      'Approval invalidated: operation arguments do not match the approved request.',
      403,
      'APPROVAL_ARGS_MISMATCH'
    )
  }

  // Atomically mark consumed (single-use) so concurrent replays fail.
  const consumed = await OperationApproval.findOneAndUpdate(
    {
      _id: approval._id,
      status: 'approved',
      consumedAt: null
    },
    {
      $set: {
        status: 'consumed',
        consumedAt: new Date()
      }
    },
    { new: true, session }
  )

  if (!consumed) {
    throw new AppError('Operation approval was already consumed.', 409, 'APPROVAL_REPLAYED')
  }

  return consumed
}
