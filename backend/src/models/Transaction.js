import mongoose from 'mongoose'

const transactionSchema = new mongoose.Schema(
  {
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
      index: true
    },
    // Unique idempotency / reference ID helps prevent duplicate financial operations.
    referenceId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 64
    },
    transactionType: {
      type: String,
      enum: ['credit', 'debit', 'transfer_in', 'transfer_out'],
      required: true
    },
    // Strictly positive integer paise; direction is encoded in transactionType.
    amountInPaise: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isSafeInteger(value) && value > 0,
        message: 'amountInPaise must be a positive safe integer.'
      }
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'reversed'],
      default: 'pending',
      required: true
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    }
  },
  { timestamps: true }
)

transactionSchema.index({ accountId: 1, createdAt: -1 })
transactionSchema.index({ status: 1 })

export const Transaction = mongoose.model('Transaction', transactionSchema)
