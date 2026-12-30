import mongoose from 'mongoose'
import { isValidIntegerPaise } from '../utils/money.js'

const cardSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: true,
      index: true
    },
    // Never store full card numbers — only last 4 digits.
    lastFourDigits: {
      type: String,
      required: true,
      match: /^\d{4}$/
    },
    cardStatus: {
      type: String,
      enum: ['active', 'blocked', 'expired'],
      default: 'active',
      required: true
    },
    // Stored as integer paise.
    transactionLimitInPaise: {
      type: Number,
      required: true,
      validate: {
        validator: isValidIntegerPaise,
        message: 'transactionLimitInPaise must be a non-negative safe integer.'
      }
    }
  },
  { timestamps: true }
)

cardSchema.index({ userId: 1, accountId: 1 })

export const Card = mongoose.model('Card', cardSchema)
