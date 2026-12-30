// =====================================================================
// JWT Token Service
// ---------------------------------------------------------------------
// Signs short-lived JWTs with explicit HS256 algorithm, issuer,
// audience, expiration, and a random `jti` (JWT ID) so logout can
// revoke tokens server-side in MongoDB.
// =====================================================================

import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { RevokedToken } from '../models/RevokedToken.js'

export const AUTH_COOKIE_NAME = 'banksafe_access_token'
const JWT_ALGORITHM = 'HS256'

export const signAccessToken = (user) => {
  const jti = crypto.randomUUID()
  const token = jwt.sign(
    {
      sub: user._id.toString(),
      jti
    },
    env.JWT_SECRET,
    {
      algorithm: JWT_ALGORITHM,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: env.JWT_EXPIRES_IN
    }
  )

  return { token, jti }
}

export const verifyAccessToken = (token) => {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: [JWT_ALGORITHM], // Prevents algorithm confusion (e.g. "none")
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE
  })
}

export const revokeToken = async (decodedPayload) => {
  if (!decodedPayload?.jti || !decodedPayload?.exp || !decodedPayload?.sub) {
    return
  }

  const expiresAt = new Date(decodedPayload.exp * 1000)
  await RevokedToken.updateOne(
    { jti: decodedPayload.jti },
    {
      $setOnInsert: {
        jti: decodedPayload.jti,
        userId: decodedPayload.sub,
        expiresAt
      }
    },
    { upsert: true }
  )
}

export const isTokenRevoked = async (jti) => {
  if (!jti) return true
  const found = await RevokedToken.exists({ jti })
  return Boolean(found)
}

export const getAuthCookieOptions = () => ({
  httpOnly: true, // Prevents JavaScript access (XSS mitigation)
  secure: env.cookieSecure, // HTTPS-only in production
  sameSite: 'lax', // Helps mitigate cross-site request forgery
  path: '/',
  maxAge: 15 * 60 * 1000 // Matches default 15m JWT expiration
})
