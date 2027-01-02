// =====================================================================
// Environment Configuration (Zod-validated)
// ---------------------------------------------------------------------
// Validates all required secrets and settings at startup so the app
// fails closed instead of running with missing or weak defaults.
// =====================================================================

import dotenv from 'dotenv'
import { z } from 'zod'

dotenv.config()

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_ISSUER: z.string().min(1).default('banksafe-ai-api'),
  JWT_AUDIENCE: z.string().min(1).default('banksafe-ai-web'),
  JWT_EXPIRES_IN: z.string().min(1).default('5h'),
  CSRF_SECRET: z.string().min(32, 'CSRF_SECRET must be at least 32 characters'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => val === 'true'),
  AI_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000'),
  AI_SERVICE_JWT_SECRET: z.string().min(32).optional(),
  AI_SERVICE_JWT_ISSUER: z.string().min(1).default('banksafe-ai-backend'),
  AI_SERVICE_JWT_AUDIENCE: z.string().min(1).default('banksafe-ai-service'),
  AI_SERVICE_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(20000)
})

export const getEnv = () => {
  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid environment configuration: ${details}`)
  }

  const data = parsed.data
  const corsOrigins = data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  return {
    ...data,
    corsOrigins,
    // Always enforce Secure cookies in production (HTTPS).
    cookieSecure: data.NODE_ENV === 'production' ? true : data.COOKIE_SECURE
  }
}

export const env = getEnv()
