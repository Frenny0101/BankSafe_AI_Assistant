import mongoose from 'mongoose'

const verificationSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    verificationMethod: {
      type: String,
      enum: ['otp', 'password_reauth', 'totp'],
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'verified', 'failed', 'expired'],
      default: 'pending',
      required: true
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 }
    }
  },
  { timestamps: true }
)

verificationSessionSchema.index({ userId: 1, status: 1 })

export const VerificationSession = mongoose.model(
  'VerificationSession',
  verificationSessionSchema
)
