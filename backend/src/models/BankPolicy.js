import mongoose from 'mongoose'

const bankPolicySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160
    },
    version: {
      type: String,
      required: true,
      trim: true,
      maxlength: 32
    },
    category: {
      type: String,
      enum: ['terms', 'security', 'ai_governance', 'privacy', 'compliance'],
      required: true
    },
    content: {
      type: String,
      required: true
    },
    approvalStatus: {
      type: String,
      enum: ['pending_review', 'approved', 'flagged', 'quarantined', 'rejected'],
      default: 'pending_review',
      required: true
    },
    contentHash: {
      type: String,
      default: null
    },
    safeFilename: {
      type: String,
      default: null
    },
    isLatest: {
      type: Boolean,
      default: true
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    suspiciousFlags: {
      type: [String],
      default: []
    }
  },
  { timestamps: true }
)

bankPolicySchema.index({ title: 1, version: 1 }, { unique: true })
bankPolicySchema.index({ approvalStatus: 1, category: 1 })

export const BankPolicy = mongoose.model('BankPolicy', bankPolicySchema)
