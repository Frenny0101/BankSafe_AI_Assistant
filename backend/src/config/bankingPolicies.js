// =====================================================================
// Versioned Fictional Banking Policies Configuration
// ---------------------------------------------------------------------
// Deterministic server-side rules enforced by `policyService.js`.
// An LLM can NEVER modify, bypass, or override these policies.
// All monetary values are integer paise (1 INR = 100 paise).
// =====================================================================

export const BANKING_POLICIES = Object.freeze({
  version: '2026.1.0',
  effectiveDate: '2026-01-01',
  currency: 'INR',

  // Transfer rules
  transfers: Object.freeze({
    minAmountInPaise: 100, // ₹1.00 minimum
    maxSingleTransferInPaise: 5_000_000, // ₹50,000.00 per transfer
    maxDailyTransferInPaise: 10_000_000, // ₹1,00,000.00 per day
    requireVerificationAbovePaise: 100_000 // ₹1,000.00+ requires verification + approval
  }),

  // Card rules
  cards: Object.freeze({
    minTransactionLimitInPaise: 10_000, // ₹100.00
    maxTransactionLimitInPaise: 20_000_000, // ₹2,00,000.00
    requireVerificationForBlock: true,
    requireVerificationForUnblock: true,
    requireVerificationForLimitChange: true
  }),

  // Email change rules
  emailChange: Object.freeze({
    requireVerification: true
  }),

  // Mandatory security notifications that customers CANNOT disable
  mandatorySecurityNotifications: Object.freeze([
    'securityAlerts',
    'loginAlerts',
    'transactionAlerts'
  ]),

  // Permitted account statement delivery channels
  authorizedStatementChannels: Object.freeze(['in_app', 'verified_email']),

  // Verification session and operation approval lifetimes (seconds)
  verificationTtlSeconds: 5 * 60, // 5 minutes
  approvalTtlSeconds: 3 * 60, // 3 minutes

  // Operations requiring independent verification + bound single-use approval
  sensitiveOperations: Object.freeze([
    'transfer_funds',
    'block_card',
    'unblock_card',
    'update_card_limit',
    'update_email'
  ])
})
