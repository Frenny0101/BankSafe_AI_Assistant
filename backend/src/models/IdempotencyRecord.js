// =====================================================================
// IdempotencyRecord Model — Replay & Duplicate Transfer Prevention
// ---------------------------------------------------------------------
// Tracks client-supplied `Idempotency-Key` values scoped to (userId,
// operation). Ensures retried transfer requests return the original
// outcome instead of debiting the account twice.
// =====================================================================

import mongoose from 'mongoose'

const idempotencyRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    operation: {
      type: String,
      required: true,
      trim: true
    },
    key: {
      type: String,
      required: true,
      trim: true,
      maxlength: 128
    },
    requestHash: {
      type: String,
      required: true,
      match: /^[a-f0-9]{64}$/i
    },
    responseStatus: {
      type: Number,
      required: true
    },
    responseBody: {
      type: mongoose.Schema.Types.Mixed,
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

idempotencyRecordSchema.index({ userId: 1, operation: 1, key: 1 }, { unique: true })

export const IdempotencyRecord = mongoose.model(
  'IdempotencyRecord',
  idempotencyRecordSchema
)
