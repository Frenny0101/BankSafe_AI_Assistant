// =====================================================================
// Audit Service — Sanitized Security & Banking Event Logging
// ---------------------------------------------------------------------
// Writes structured audit events to `SecurityEvent` without ever
// storing passwords, OTPs, tokens, or full card numbers.
// =====================================================================

import { SecurityEvent } from '../models/SecurityEvent.js'
import { logger } from '../utils/logger.js'

export const recordAuditEvent = async ({
  userId = null,
  category,
  severity = 'low',
  actionTaken = 'logged',
  sanitizedDetails
}) => {
  try {
    await SecurityEvent.create({
      userId,
      category,
      severity,
      actionTaken,
      sanitizedDetails: String(sanitizedDetails).slice(0, 1000)
    })
  } catch (err) {
    logger.warn('Failed to persist SecurityEvent audit record', {
      errorMessage: err.message
    })
  }
}
