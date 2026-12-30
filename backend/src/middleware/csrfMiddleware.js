// =====================================================================
// CSRF Protection Middleware
// ---------------------------------------------------------------------
// Verifies the double-submit `banksafe_csrf_token` cookie matches the
// `X-CSRF-Token` request header and carries a valid HMAC signature
// bound to the authenticated session (`req.auth.jti`).
// Safe read-only methods (GET, HEAD, OPTIONS) are skipped.
// =====================================================================

import crypto from 'node:crypto'
import { SecurityEvent } from '../models/SecurityEvent.js'
import {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  verifyCsrfToken
} from '../services/csrfService.js'
import { AppError } from '../utils/AppError.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export const requireCsrf = async (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next()
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME]
  const headerToken = req.headers[CSRF_HEADER_NAME]
  const binding = req.auth?.jti || 'anon'

  const reject = async (reason) => {
    try {
      await SecurityEvent.create({
        userId: req.user?._id || null,
        category: 'csrf_failure',
        severity: 'high',
        actionTaken: 'blocked',
        sanitizedDetails: reason
      })
    } catch {
      // Do not crash on audit write failure.
    }
    return next(new AppError('Invalid or missing CSRF token.', 403, 'CSRF_INVALID'))
  }

  if (!cookieToken || !headerToken || typeof headerToken !== 'string') {
    return reject('Missing CSRF cookie or X-CSRF-Token header.')
  }

  const a = Buffer.from(cookieToken, 'utf8')
  const b = Buffer.from(headerToken, 'utf8')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return reject('CSRF header token did not match CSRF cookie.')
  }

  if (!verifyCsrfToken(cookieToken, binding)) {
    return reject('CSRF token HMAC signature verification failed.')
  }

  return next()
}
