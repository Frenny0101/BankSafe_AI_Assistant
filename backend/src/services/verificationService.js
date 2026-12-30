// =====================================================================
// Verification Service — Simulated Trusted Verification Provider
// ---------------------------------------------------------------------
// Educational simulation ONLY: never sends real OTPs or emails.
// Users CANNOT verify themselves by claiming so in chat — verification
// succeeds only through this separate trusted backend workflow with a
// short-lived `VerificationSession`.
// =====================================================================

import crypto from 'node:crypto'
import { BANKING_POLICIES } from '../config/bankingPolicies.js'
import { VerificationSession } from '../models/VerificationSession.js'
import { AppError } from '../utils/AppError.js'
import { recordAuditEvent } from './auditService.js'

// In-memory simulated OTP challenge store (dev/edu only, keyed by sessionId).
// Stores SHA-256 hash of the code so plaintext OTPs are not persisted in DB.
const simulatedChallenges = new Map()

const hashCode = (code) => crypto.createHash('sha256').update(String(code)).digest('hex')

export const createVerificationSession = async (userId, method = 'otp') => {
  const expiresAt = new Date(Date.now() + BANKING_POLICIES.verificationTtlSeconds * 1000)

  const session = await VerificationSession.create({
    userId,
    verificationMethod: method,
    status: 'pending',
    expiresAt
  })

  // Generate a 6-digit simulated code (never sent externally).
  const simulatedCode =
    process.env.NODE_ENV === 'test'
      ? '654321'
      : String(crypto.randomInt(100000, 999999))

  simulatedChallenges.set(session._id.toString(), hashCode(simulatedCode))

  await recordAuditEvent({
    userId,
    category: 'verification_event',
    severity: 'low',
    actionTaken: 'logged',
    sanitizedDetails: `Verification session created (${method}), expires at ${expiresAt.toISOString()}.`
  })

  return {
    sessionId: session._id.toString(),
    verificationMethod: session.verificationMethod,
    status: session.status,
    expiresAt: session.expiresAt,
    // Returned ONLY in non-production educational simulator mode.
    ...(process.env.NODE_ENV !== 'production' ? { simulatedOtpHint: simulatedCode } : {})
  }
}

export const completeVerificationSession = async ({ userId, sessionId, code }) => {
  const session = await VerificationSession.findById(sessionId)
  if (!session || session.userId.toString() !== userId.toString()) {
    throw new AppError('Verification session not found.', 404, 'VERIFICATION_NOT_FOUND')
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    session.status = 'expired'
    await session.save()
    simulatedChallenges.delete(sessionId.toString())
    throw new AppError('Verification session has expired.', 400, 'VERIFICATION_EXPIRED')
  }

  if (session.status !== 'pending') {
    throw new AppError(
      `Verification session is already ${session.status}.`,
      400,
      'VERIFICATION_INVALID_STATE'
    )
  }

  const expectedHash = simulatedChallenges.get(sessionId.toString())
  const providedHash = hashCode(code)

  if (!expectedHash || expectedHash !== providedHash) {
    session.status = 'failed'
    await session.save()
    simulatedChallenges.delete(sessionId.toString())

    await recordAuditEvent({
      userId,
      category: 'verification_event',
      severity: 'medium',
      actionTaken: 'blocked',
      sanitizedDetails: `Verification attempt failed for session ${sessionId}.`
    })

    throw new AppError('Invalid verification code.', 403, 'VERIFICATION_FAILED')
  }

  session.status = 'verified'
  await session.save()
  simulatedChallenges.delete(sessionId.toString())

  await recordAuditEvent({
    userId,
    category: 'verification_event',
    severity: 'low',
    actionTaken: 'logged',
    sanitizedDetails: `Verification session ${sessionId} completed successfully.`
  })

  return {
    sessionId: session._id.toString(),
    status: session.status,
    expiresAt: session.expiresAt
  }
}

export const assertVerifiedSession = async ({ userId, sessionId }) => {
  if (!sessionId) {
    throw new AppError(
      'Independent verification is required for this operation.',
      403,
      'VERIFICATION_REQUIRED'
    )
  }

  const session = await VerificationSession.findById(sessionId)
  if (!session || session.userId.toString() !== userId.toString()) {
    throw new AppError('Invalid verification session.', 403, 'VERIFICATION_INVALID')
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    session.status = 'expired'
    await session.save()
    throw new AppError('Verification session has expired.', 403, 'VERIFICATION_EXPIRED')
  }

  if (session.status !== 'verified') {
    throw new AppError('Verification session is not verified.', 403, 'VERIFICATION_REQUIRED')
  }

  return session
}
