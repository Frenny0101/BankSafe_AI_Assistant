// =====================================================================
// Local Administrator Setup Script
// ---------------------------------------------------------------------
// Public registration ONLY creates customer accounts. Use this local
// CLI script to create an administrator account safely.
//
// Usage (PowerShell):
//   $env:ADMIN_NAME="Dana Reyes"
//   $env:ADMIN_EMAIL="dana.reyes@banksafe.example"
//   $env:ADMIN_PASSWORD="StrongPassword!2026"
//   npm run create-admin
// =====================================================================

import dotenv from 'dotenv'
import { z } from 'zod'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { User } from '../models/User.js'
import { hashPassword } from '../services/passwordService.js'
import { logger } from '../utils/logger.js'

dotenv.config()

const adminInputSchema = z.object({
  ADMIN_NAME: z.string().trim().min(2).max(80),
  ADMIN_EMAIL: z.string().trim().toLowerCase().email().max(120),
  ADMIN_PASSWORD: z.string().min(12, 'Admin password must be at least 12 characters.').max(128),
  MONGODB_URI: z.string().min(1)
})

const run = async () => {
  const parsed = adminInputSchema.safeParse(process.env)
  if (!parsed.success) {
    logger.error('Missing or invalid admin setup environment variables', {
      issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
    })
    process.exit(1)
  }

  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, MONGODB_URI } = parsed.data

  await connectDatabase(MONGODB_URI)
  try {
    const existing = await User.findOne({ email: ADMIN_EMAIL })
    if (existing) {
      logger.warn('Administrator email already exists; no changes made', {
        email: ADMIN_EMAIL
      })
      return
    }

    const passwordHash = await hashPassword(ADMIN_PASSWORD)
    const admin = await User.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      passwordHash,
      role: 'administrator',
      isActive: true
    })

    logger.info('Administrator account created successfully', {
      id: admin._id.toString(),
      email: admin.email,
      role: admin.role
    })
  } finally {
    await disconnectDatabase()
  }
}

run().catch((err) => {
  logger.error('Admin setup failed', { errorMessage: err.message })
  process.exit(1)
})
