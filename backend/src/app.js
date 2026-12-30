// =====================================================================
// BankSafe AI — Express Application Factory
// ---------------------------------------------------------------------
// Separated from `server.js` so Supertest can import `app` directly
// without binding to a network port.
// =====================================================================

import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js'
import { generalLimiter } from './middleware/rateLimitMiddleware.js'
import { preventNoSqlInjection } from './middleware/sanitizeMiddleware.js'
import adminRoutes from './routes/adminRoutes.js'
import aiRoutes from './routes/aiRoutes.js'
import authRoutes from './routes/authRoutes.js'
import bankingRoutes from './routes/bankingRoutes.js'
import healthRoutes from './routes/healthRoutes.js'
import securityWorkflowRoutes from './routes/securityWorkflowRoutes.js'

export const createApp = () => {
  const app = express()

  // Remove Express fingerprint header.
  app.disable('x-powered-by')

  // Security headers (CSP, X-Content-Type-Options, Frameguard, HSTS, etc.)
  app.use(helmet())

  // Explicit CORS allowlist with credentials support for HttpOnly cookies.
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin / server-to-server / curl / Supertest requests with no Origin header.
        if (!origin) return callback(null, true)
        if (env.corsOrigins.includes(origin)) {
          return callback(null, true)
        }
        return callback(new Error('Not allowed by CORS'))
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Idempotency-Key']
    })
  )

  // General rate limiting across all API routes.
  app.use('/api', generalLimiter)

  // Strict JSON body size limit to reduce DoS surface.
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  // Block MongoDB operator injection ($ne, $gt, dotted keys, etc.).
  app.use(preventNoSqlInjection)

  // API Routes
  app.use('/api/health', healthRoutes)
  app.use('/api/auth', authRoutes)
  app.use('/api/admin', adminRoutes)
  app.use('/api/banking', bankingRoutes)
  app.use('/api/security', securityWorkflowRoutes)
  app.use('/api/ai', aiRoutes)

  // 404 & centralized safe error handling
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}

export const app = createApp()
