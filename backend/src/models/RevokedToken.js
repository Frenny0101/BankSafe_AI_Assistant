// =====================================================================
// RevokedToken Model — Server-Side Logout Invalidation
// ---------------------------------------------------------------------
// When a user logs out, the JWT's unique `jti` claim is stored here
// until its natural expiration (`expiresAt`). MongoDB's TTL index
// automatically removes expired entries so the collection stays small.
// =====================================================================

import mongoose from 'mongoose'

const revokedTokenSchema = new mongoose.Schema(
  {
    jti: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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

export const RevokedToken = mongoose.model('RevokedToken', revokedTokenSchema)
