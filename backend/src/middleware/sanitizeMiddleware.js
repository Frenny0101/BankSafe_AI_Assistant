// =====================================================================
// NoSQL Injection Protection Middleware
// ---------------------------------------------------------------------
// Rejects any request payload (body, query, or params) containing keys
// starting with `$` or containing `.` (MongoDB query operators like
// `$ne`, `$gt`, `$where`), preventing operator-injection attacks.
// =====================================================================

import { AppError } from '../utils/AppError.js'

const hasUnsafeMongoKey = (value) => {
  if (value === null || typeof value !== 'object') {
    return false
  }
  if (Array.isArray(value)) {
    return value.some(hasUnsafeMongoKey)
  }
  for (const [key, nested] of Object.entries(value)) {
    if (key.startsWith('$') || key.includes('.')) {
      return true
    }
    if (hasUnsafeMongoKey(nested)) {
      return true
    }
  }
  return false
}

export const preventNoSqlInjection = (req, _res, next) => {
  if (
    hasUnsafeMongoKey(req.body) ||
    hasUnsafeMongoKey(req.query) ||
    hasUnsafeMongoKey(req.params)
  ) {
    return next(
      new AppError(
        'Invalid request payload: disallowed characters in field names.',
        400,
        'UNSAFE_INPUT'
      )
    )
  }
  return next()
}
