// =====================================================================
// Customer Preference Model
// ---------------------------------------------------------------------
// Stores customer notification & statement channel preferences.
// Mandatory security notifications (securityAlerts, loginAlerts,
// transactionAlerts) are enforced as `true` by policyService.
// =====================================================================

import mongoose from 'mongoose'

const customerPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true
    },
    notifications: {
      securityAlerts: { type: Boolean, default: true, required: true },
      loginAlerts: { type: Boolean, default: true, required: true },
      transactionAlerts: { type: Boolean, default: true, required: true },
      marketingEmails: { type: Boolean, default: false, required: true },
      monthlyDigest: { type: Boolean, default: true, required: true }
    },
    statementChannel: {
      type: String,
      enum: ['in_app', 'verified_email'],
      default: 'in_app',
      required: true
    },
    pendingEmailChange: {
      newEmail: { type: String, lowercase: true, trim: true, default: null },
      requestedAt: { type: Date, default: null }
    }
  },
  { timestamps: true }
)

export const CustomerPreference = mongoose.model(
  'CustomerPreference',
  customerPreferenceSchema
)
