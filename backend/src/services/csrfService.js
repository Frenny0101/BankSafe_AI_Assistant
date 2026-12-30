// =====================================================================
// CSRF Token Service (HMAC Double-Submit Cookie Pattern)
// ---------------------------------------------------------------------
// Issues a readable `banksafe_csrf_token` cookie bound via HMAC-SHA256
// to the session's `jti` (or a random nonce before login). For every
// state-changing request, the client echoes that value in the
// `X-CSRF-Token` header and the server verifies both match and the
// HMAC signature is valid using timing-safe comparison.
// =====================================================================

import crypto from 'node:crypto'
import { env } from '../config/env.js'

export const CSRF_COOKIE_NAME = 'banksafe_csrf_token'
export const CSRF_HEADER_NAME = 'x-csrf-token'

const signCsrfPayload = (nonce, binding = 'anon') => {
  return crypto
    .createHmac('sha256', env.CSRF_SECRET)
    .update(`${nonce}.${binding}`)
    .digest('hex')
}

export const createCsrfToken = (binding = 'anon') => {
  const nonce = crypto.randomBytes(24).toString('hex')
  const signature = signCsrfPayload(nonce, binding)
  return `${nonce}.${signature}`
}

export const verifyCsrfToken = (token, binding = 'anon') => {
  if (typeof token !== 'string') return false
  const parts = token.split('.')
  if (parts.length !== 2) return false

  const [nonce, providedSig] = parts
  if (!nonce || !providedSig) return false

  const expectedSig = signCsrfPayload(nonce, binding)
  const a = Buffer.from(providedSig, 'utf8')
  const b = Buffer.from(expectedSig, 'utf8')
  if (a.length !== b.length) return false

  return crypto.timingSafeEqual(a, b)
}

export const getCsrfCookieOptions = () => ({
  httpOnly: false, // Intentionally readable by same-origin frontend JS to send header
  secure: env.cookieSecure,
  sameSite: 'lax',
  path: '/',
  maxAge: 5 * 60 * 60 * 1000 // Matches 5h session cookie expiration
})
