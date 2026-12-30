import mongoose from 'mongoose'

const citationSchema = new mongoose.Schema(
  {
    policyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BankPolicy',
      required: true
    },
    title: { type: String, required: true, trim: true },
    section: { type: String, trim: true, default: '' }
  },
  { _id: false }
)

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true
    },
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true
    },
    content: {
      type: String,
      required: true,
      maxlength: 8000
    },
    citations: {
      type: [citationSchema],
      default: []
    },
    blockedByGuardrail: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
)

messageSchema.index({ conversationId: 1, createdAt: 1 })

export const Message = mongoose.model('Message', messageSchema)
