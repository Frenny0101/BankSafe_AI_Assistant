import mongoose from 'mongoose'
import { isValidIntegerPaise } from '../utils/money.js'

const accountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    accountNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: /^[A-Z0-9]{8,20}$/
    },
    accountType: {
      type: String,
      enum: ['savings', 'checking', 'salary'],
      default: 'savings',
      required: true
    },
    // Stored as integer minor units (paise) to avoid floating-point errors.
    balanceInPaise: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: isValidIntegerPaise,
        message: 'balanceInPaise must be a non-negative safe integer.'
      }
    },
    currency: {
      type: String,
      enum: ['INR', 'USD'],
      default: 'INR',
      required: true
    },
    status: {
      type: String,
      enum: ['active', 'frozen', 'closed'],
      default: 'active',
      required: true
    }
  },
  { timestamps: true }
)

accountSchema.index({ userId: 1, status: 1 })

export const Account = mongoose.model('Account', accountSchema)
