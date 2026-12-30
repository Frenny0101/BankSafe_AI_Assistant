// =====================================================================
// Authentication Controller
// ---------------------------------------------------------------------
// Handles registration, login, logout (with server-side token
// revocation), and current-user lookup.
//
// SECURITY DECISIONS:
// • Public registration ALWAYS assigns role: 'customer'. Any extra
//   fields like `role: "administrator"` are rejected by Zod `.strict()`.
// • Tokens are placed ONLY in HttpOnly cookies, never returned in JSON
//   bodies (prevents XSS token theft from localStorage).
// • A session-bound CSRF token is issued in a readable cookie so the
//   frontend can send it back via the `X-CSRF-Token` header.
// =====================================================================

import { SecurityEvent, User } from '../models/index.js'
import {
  createCsrfToken,
  CSRF_COOKIE_NAME,
  getCsrfCookieOptions
} from '../services/csrfService.js'
import { hashPassword, verifyPassword } from '../services/passwordService.js'
import { provisionStarterAccountForUser } from '../services/onboardingService.js'
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  revokeToken,
  signAccessToken
} from '../services/tokenService.js'
import { AppError } from '../utils/AppError.js'

const toSafeUser = (userDoc) => ({
  id: userDoc._id.toString(),
  name: userDoc.name,
  email: userDoc.email,
  role: userDoc.role,
  isActive: userDoc.isActive,
  createdAt: userDoc.createdAt,
  updatedAt: userDoc.updatedAt
})

const issueSessionCookies = (res, user) => {
  const { token, jti } = signAccessToken(user)
  const csrfToken = createCsrfToken(jti)

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions())
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions())

  return { csrfToken }
}

const clearSessionCookies = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, { ...getAuthCookieOptions(), maxAge: 0 })
  res.clearCookie(CSRF_COOKIE_NAME, { ...getCsrfCookieOptions(), maxAge: 0 })
}

export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body

    const existing = await User.exists({ email })
    if (existing) {
      return next(
        new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS')
      )
    }

    const passwordHash = await hashPassword(password)

    // Explicitly assign role 'customer' — public signup can NEVER create admins.
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'customer',
      isActive: true
    })

    // In local development, provision a synthetic INR starter account & masked card
    // so new customers can immediately explore cards, dashboard, and transfers.
    await provisionStarterAccountForUser(user._id)

    const { csrfToken } = issueSessionCookies(res, user)

    return res.status(201).json({
      success: true,
      user: toSafeUser(user),
      csrfToken
    })
  } catch (err) {
    return next(err)
  }
}

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body

    // Explicitly opt-in to `passwordHash` because the schema uses `select: false`.
    const user = await User.findOne({ email }).select('+passwordHash')
    if (!user) {
      await SecurityEvent.create({
        category: 'auth_failure',
        severity: 'low',
        actionTaken: 'blocked',
        sanitizedDetails: 'Failed login attempt for unknown email.'
      })
      return next(new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS'))
    }

    const passwordMatches = await verifyPassword(user.passwordHash, password)
    if (!passwordMatches) {
      await SecurityEvent.create({
        userId: user._id,
        category: 'auth_failure',
        severity: 'medium',
        actionTaken: 'blocked',
        sanitizedDetails: 'Failed login attempt due to incorrect password.'
      })
      return next(new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS'))
    }

    if (!user.isActive) {
      return next(
        new AppError('Account is deactivated. Contact support.', 403, 'ACCOUNT_DEACTIVATED')
      )
    }

    const { csrfToken } = issueSessionCookies(res, user)

    return res.status(200).json({
      success: true,
      user: toSafeUser(user),
      csrfToken
    })
  } catch (err) {
    return next(err)
  }
}

export const logout = async (req, res, next) => {
  try {
    // Invalidate the current JWT server-side so replay fails even if copied.
    await revokeToken(req.auth)
    clearSessionCookies(res)

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    })
  } catch (err) {
    return next(err)
  }
}

export const me = async (req, res) => {
  const existingCsrf = req.cookies?.[CSRF_COOKIE_NAME]
  const csrfToken = existingCsrf || createCsrfToken(req.auth.jti)

  if (!existingCsrf) {
    res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions())
  }

  return res.status(200).json({
    success: true,
    user: toSafeUser(req.user),
    csrfToken
  })
}
