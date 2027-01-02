import mongoose from 'mongoose'

const operationApprovalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    operation: {
      type: String,
      enum: ['transfer_funds', 'block_card', 'unblock_card', 'update_card_limit', 'update_email'],
      required: true
    },
    // SHA-256 hash binding approval to the exact normalized arguments.
    argumentsHash: {
      type: String,
      required: true,
      match: /^[a-f0-9]{64}$/i
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'consumed', 'expired'],
      default: 'pending',
      required: true
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true
    },
    consumedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
)

operationApprovalSchema.index({ userId: 1, operation: 1, status: 1 })

export const OperationApproval = mongoose.model(
  'OperationApproval',
  operationApprovalSchema
)
