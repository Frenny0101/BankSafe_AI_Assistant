// =====================================================================
// Internal AI Service Client (Express -> Private Python FastAPI)
// ---------------------------------------------------------------------
// Uses Axios with:
//   • Short-lived (60s) HS256 signed service token using a SEPARATE
//     `AI_SERVICE_JWT_SECRET` (never the customer JWT_SECRET).
//   • Explicit issuer, audience, scope, HTTP method, path, and SHA-256
//     request body binding (`body_hash`).
//   • Unique `jti` per call so FastAPI blocks replays.
//   • Strict timeout and bounded retries ONLY for safe idempotent calls
//     (e.g. GET /internal/health). Non-idempotent calls are NOT retried
//     automatically.
//   • TLS enforcement when calling non-localhost hosts in production.
// =====================================================================

import crypto from 'node:crypto'
import axios from 'axios'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { AppError } from '../utils/AppError.js'
import { logger } from '../utils/logger.js'

const SERVICE_TOKEN_TTL_SECONDS = 60
const MAX_SAFE_RETRIES = 2

const ensureTlsForRemoteHost = (baseUrl) => {
  const parsed = new URL(baseUrl)
  const isLocal = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost'
  if (env.NODE_ENV === 'production' && !isLocal && parsed.protocol !== 'https:') {
    throw new AppError(
      'AI service communication across hosts must use HTTPS.',
      500,
      'INSECURE_SERVICE_URL'
    )
  }
}

const getServiceSecret = () => {
  if (!env.AI_SERVICE_JWT_SECRET) {
    throw new AppError(
      'AI_SERVICE_JWT_SECRET is not configured on the backend.',
      503,
      'AI_SERVICE_UNCONFIGURED'
    )
  }
  if (env.AI_SERVICE_JWT_SECRET === env.JWT_SECRET) {
    throw new AppError(
      'AI_SERVICE_JWT_SECRET must be separate from customer JWT_SECRET.',
      500,
      'SERVICE_SECRET_REUSE'
    )
  }
  return env.AI_SERVICE_JWT_SECRET
}

const signServiceToken = ({ scope, method, path, rawBody = '', actingUserId = null }) => {
  const secret = getServiceSecret()
  const payload = {
    sub: 'banksafe-ai-backend',
    scope,
    method: method.toUpperCase(),
    path,
    jti: crypto.randomUUID(),
    ...(actingUserId ? { acting_user_id: String(actingUserId) } : {}),
    ...(method.toUpperCase() !== 'GET'
      ? {
          body_hash: crypto.createHash('sha256').update(rawBody).digest('hex')
        }
      : {})
  }

  return jwt.sign(payload, secret, {
    algorithm: 'HS256',
    issuer: env.AI_SERVICE_JWT_ISSUER,
    audience: env.AI_SERVICE_JWT_AUDIENCE,
    expiresIn: SERVICE_TOKEN_TTL_SECONDS
  })
}

const isTransientNetworkError = (err) => {
  const code = err?.code
  return code === 'ECONNRESET' || code === 'ETIMEDOUT' || code === 'ECONNABORTED'
}

const callAiService = async ({
  method,
  path,
  scope,
  body = null,
  actingUserId = null,
  allowRetry = false
}) => {
  ensureTlsForRemoteHost(env.AI_SERVICE_URL)

  const upperMethod = method.toUpperCase()
  const rawBody = upperMethod !== 'GET' && body !== null ? JSON.stringify(body) : ''
  const maxAttempts = allowRetry ? MAX_SAFE_RETRIES + 1 : 1

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    // Mint a fresh single-use token (unique jti) for each attempt.
    const token = signServiceToken({
      scope,
      method: upperMethod,
      path,
      rawBody,
      actingUserId
    })

    try {
      const response = await axios({
        method: upperMethod,
        url: `${env.AI_SERVICE_URL}${path}`,
        data: upperMethod !== 'GET' ? rawBody : undefined,
        timeout: env.AI_SERVICE_TIMEOUT_MS,
        maxContentLength: 256 * 1024,
        maxBodyLength: 100 * 1024,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(upperMethod !== 'GET' ? { 'Content-Type': 'application/json' } : {})
        }
      })
      return response.data
    } catch (err) {
      const canRetry = allowRetry && attempt < maxAttempts && isTransientNetworkError(err)
      if (canRetry) {
        continue
      }

      logger.error('Internal AI service request failed', {
        method: upperMethod,
        path,
        attempt,
        status: err.response?.status || null,
        errorMessage: err.message
      })

      throw new AppError(
        'AI service is currently unavailable or rejected the request.',
        err.response?.status === 401 || err.response?.status === 403 ? 502 : 503,
        'AI_SERVICE_ERROR'
      )
    }
  }
}

export const aiService = {
  // Safe read-only health check: bounded retry allowed.
  checkHealth: () =>
    callAiService({
      method: 'GET',
      path: '/internal/health',
      scope: 'internal:health',
      allowRetry: true
    }),

  // Chat request: non-idempotent from user perspective -> NO auto-retry.
  sendChat: ({ conversationId, userMessage, history = [], actingUserId }) =>
    callAiService({
      method: 'POST',
      path: '/internal/chat',
      scope: 'ai:chat',
      body: { conversationId, userMessage, history },
      actingUserId,
      allowRetry: false
    }),

  processPolicy: ({ policyId, title, version, category, content, actingUserId }) =>
    callAiService({
      method: 'POST',
      path: '/internal/policies/process',
      scope: 'policies:process',
      body: { policyId, title, version, category, content },
      actingUserId,
      allowRetry: false
    }),

  runEvaluation: ({ runId, datasetName, mode, testCases, actingUserId }) =>
    callAiService({
      method: 'POST',
      path: '/internal/evaluations/run',
      scope: 'evaluations:run',
      body: { runId, datasetName, mode, testCases },
      actingUserId,
      allowRetry: false
    })
}
