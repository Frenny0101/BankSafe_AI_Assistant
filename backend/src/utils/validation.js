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
