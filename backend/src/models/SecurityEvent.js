import mongoose from 'mongoose'

const securityEventSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    category: {
      type: String,
      enum: [
        'prompt_injection',
        'unauthorized_tool_request',
        'pii_redaction',
        'replay_attempt',
        'access_control_violation',
        'auth_failure',
        'csrf_failure',
        'suspicious_document',
        'role_change',
        'account_status_change',
        'policy_violation',
        'verification_event',
        'approval_event',
        'transfer_completed',
        'transfer_denied',
        'card_blocked',
        'card_unblocked',
        'card_limit_updated',
        'preference_updated',
        'email_change_requested'
      ],
      required: true
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: true
    },
    actionTaken: {
      type: String,
      enum: ['blocked', 'quarantined', 'sanitized', 'flagged', 'logged'],
      required: true
    },
    // Sanitized message only — never store raw passwords, tokens or full card numbers.
    sanitizedDetails: {
      type: String,
      required: true,
      maxlength: 1000
    }
  },
  { timestamps: true }
)

securityEventSchema.index({ category: 1, severity: 1, createdAt: -1 })

export const SecurityEvent = mongoose.model('SecurityEvent', securityEventSchema)
