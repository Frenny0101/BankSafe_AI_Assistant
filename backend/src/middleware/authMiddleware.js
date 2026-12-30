// =====================================================================
// Authentication & Authorization Middleware
// ---------------------------------------------------------------------
// 1. `requireAuth` reads the HttpOnly JWT cookie, verifies its
//    signature, algorithm, issuer, audience, and expiration, checks
//    the server-side revocation list, and loads the CURRENT user from
//    MongoDB so deactivated accounts or changed roles take effect
//    immediately.
// 2. `requireRole(...roles)` enforces least-privilege access control
//    server-side using the freshly loaded database role (never a role
//    sent by the frontend).
// =====================================================================

import { User, SecurityEvent } from '../models/index.js'
import {
  AUTH_COOKIE_NAME,
  isTokenRevoked,
  verifyAccessToken
} from '../services/tokenService.js'
import { AppError } from '../utils/AppError.js'

const logSecurityEvent = async (payload) => {
  try {
    await SecurityEvent.create(payload)
  } catch {
    // Logging should never crash request handling.
  }
}

export const requireAuth = async (req, _res, next) => {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME]
    if (!token) {
      return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'))
    }

    let decoded
    try {
      decoded = verifyAccessToken(token)
    } catch {
      await logSecurityEvent({
        category: 'auth_failure',
        severity: 'medium',
        actionTaken: 'blocked',
        sanitizedDetails: 'Rejected invalid or expired access token.'
      })
      return next(new AppError('Invalid or expired session.', 401, 'INVALID_TOKEN'))
    }

    // Fail closed if the token has been revoked by logout.
    if (await isTokenRevoked(decoded.jti)) {
      return next(new AppError('Session has been logged out.', 401, 'TOKEN_REVOKED'))
    }

    // Always re-read user status and role from MongoDB — never trust client/token role.
    const user = await User.findById(decoded.sub)
    if (!user) {
      return next(new AppError('Account not found.', 401, 'INVALID_USER'))
    }
    if (!user.isActive) {
      return next(
        new AppError('Account is deactivated. Contact support.', 403, 'ACCOUNT_DEACTIVATED')
      )
    }

    req.user = user
    req.auth = decoded
    return next()
  } catch (err) {
    return next(err)
  }
}

export const requireRole = (...allowedRoles) => async (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'))
  }
  if (!allowedRoles.includes(req.user.role)) {
    await logSecurityEvent({
      userId: req.user._id,
      category: 'access_control_violation',
      severity: 'high',
      actionTaken: 'blocked',
      sanitizedDetails: `User with role '${req.user.role}' attempted restricted action on ${req.method} ${req.baseUrl}${req.path}.`
    })
    return next(new AppError('Forbidden: insufficient permissions.', 403, 'FORBIDDEN'))
  }
  return next()
}
