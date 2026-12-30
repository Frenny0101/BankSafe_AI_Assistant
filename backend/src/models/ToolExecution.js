import mongoose from 'mongoose'

const toolExecutionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      default: null
    },
    approvalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'OperationApproval',
      default: null
    },
    toolName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    status: {
      type: String,
      enum: ['proposed', 'authorized', 'rejected', 'executed', 'failed'],
      required: true
    },
    argumentsHash: {
      type: String,
      required: true,
      match: /^[a-f0-9]{64}$/i
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    }
  },
  { timestamps: true }
)

toolExecutionSchema.index({ userId: 1, createdAt: -1 })
toolExecutionSchema.index({ status: 1 })

export const ToolExecution = mongoose.model('ToolExecution', toolExecutionSchema)
