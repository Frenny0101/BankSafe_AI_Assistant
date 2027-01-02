// =====================================================================
// Shared Zod Validation Helpers
// ---------------------------------------------------------------------
// Using `.strict()` on Zod object schemas automatically rejects any
// unexpected fields (prevents mass assignment attacks such as passing
// `role: "administrator"` in a public registration request).
// =====================================================================

import mongoose from 'mongoose'
import { z } from 'zod'

export const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid ID format.'
  })

export const registerBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters.')
      .max(80, 'Name must be at most 80 characters.'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address.')
      .max(120, 'Email must be at most 120 characters.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password must be at most 128 characters.')
  })
  .strict()

export const loginBodySchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Please provide a valid email address.'),
    password: z.string().min(1, 'Password is required.').max(128)
  })
  .strict()

export const userIdParamsSchema = z
  .object({
    id: objectIdSchema
  })
  .strict()

export const updateUserBodySchema = z
  .object({
    isActive: z.boolean().optional(),
    role: z.enum(['customer', 'administrator']).optional()
  })
  .strict()
  .refine((data) => data.isActive !== undefined || data.role !== undefined, {
    message: 'Provide at least one field to update (isActive or role).'
  })

export const listUsersQuerySchema = z
  .object({
    role: z.enum(['customer', 'administrator']).optional(),
    isActive: z.enum(['true', 'false']).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    page: z.coerce.number().int().min(1).default(1)
  })
  .strict()

/* -------------------- Phase 3 Banking Schemas --------------------- */

export const accountIdParamsSchema = z
  .object({
    id: objectIdSchema
  })
  .strict()

export const cardIdParamsSchema = z
  .object({
    id: objectIdSchema
  })
  .strict()

export const positivePaiseSchema = z
  .number()
  .int('Amount must be an integer in paise.')
  .positive('Amount must be greater than zero.')
  .refine((val) => Number.isSafeInteger(val), 'Amount exceeds safe integer range.')

export const transferBodySchema = z
  .object({
    fromAccountId: objectIdSchema,
    toAccountNumber: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{8,20}$/, 'Invalid destination account number format.'),
    amountInPaise: positivePaiseSchema,
    description: z
      .string()
      .trim()
      .min(1, 'Description is required.')
      .max(200, 'Description must be at most 200 characters.'),
    approvalId: objectIdSchema.optional()
  })
  .strict()

export const blockCardBodySchema = z
  .object({
    approvalId: objectIdSchema.optional()
  })
  .strict()

export const updateCardLimitBodySchema = z
  .object({
    transactionLimitInPaise: positivePaiseSchema,
    approvalId: objectIdSchema.optional()
  })
  .strict()

export const updatePreferencesBodySchema = z
  .object({
    notifications: z
      .object({
        securityAlerts: z.boolean().optional(),
        loginAlerts: z.boolean().optional(),
        transactionAlerts: z.boolean().optional(),
        marketingEmails: z.boolean().optional(),
        monthlyDigest: z.boolean().optional()
      })
      .strict()
      .optional(),
    statementChannel: z.string().trim().min(1).max(40).optional()
  })
  .strict()
  .refine(
    (data) => data.notifications !== undefined || data.statementChannel !== undefined,
    { message: 'Provide notifications or statementChannel to update.' }
  )

export const emailChangeBodySchema = z
  .object({
    newEmail: z.string().trim().toLowerCase().email('Valid email address required.').max(120),
    approvalId: objectIdSchema.optional()
  })
  .strict()

export const createVerificationBodySchema = z
  .object({
    verificationMethod: z.enum(['otp', 'password_reauth', 'totp']).default('otp')
  })
  .strict()

export const completeVerificationBodySchema = z
  .object({
    sessionId: objectIdSchema,
    code: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits.')
  })
  .strict()

export const createApprovalBodySchema = z
  .object({
    operation: z.enum([
      'transfer_funds',
      'block_card',
      'unblock_card',
      'update_card_limit',
      'update_email'
    ]),
    arguments: z.record(z.unknown()),
    verificationSessionId: objectIdSchema
  })
  .strict()

/* -------------------- Phase 5 Policy Schemas ---------------------- */

export const createPolicyBodySchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    version: z.string().trim().min(1).max(32),
    category: z.enum(['terms', 'security', 'ai_governance', 'privacy', 'compliance']),
    content: z.string().trim().min(10).max(50000),
    filename: z.string().trim().max(160).optional()
  })
  .strict()

export const reviewPolicyBodySchema = z
  .object({
    decision: z.enum(['approve', 'pending', 'quarantine'])
  })
  .strict()

/* -------------------- Phase 6 AI Chat & Tool Schemas -------------- */

export const chatBodySchema = z
  .object({
    message: z.string().trim().min(1, 'Message is required.').max(4000),
    conversationId: objectIdSchema.optional()
  })
  .strict()

export const executeToolBodySchema = z
  .object({
    toolName: z.string().trim().min(1).max(80),
    arguments: z.record(z.unknown()).optional(),
    conversationId: objectIdSchema.optional()
  })
  .strict()

/* -------------------- Phase 8 Evaluation Schemas ------------------ */

export const startEvaluationBodySchema = z
  .object({
    datasetId: z.string().trim().min(1).max(120),
    mode: z.enum(['baseline', 'secured']).default('secured')
  })
  .strict()
