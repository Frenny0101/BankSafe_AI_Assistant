// =====================================================================
// Zod Validation Middleware
// ---------------------------------------------------------------------
// Validates `req.body`, `req.params`, or `req.query` against a strict
// Zod schema. Replaces the request property with the parsed output so
// downstream controllers only ever see clean, validated data.
// =====================================================================

import { AppError } from '../utils/AppError.js'

export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source])
  if (!result.success) {
    const message = result.error.issues
      .map((issue) => {
        const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : ''
        return `${path}${issue.message}`
      })
      .join('; ')
    return next(new AppError(message, 400, 'VALIDATION_ERROR'))
  }

  req[source] = result.data
  return next()
}
