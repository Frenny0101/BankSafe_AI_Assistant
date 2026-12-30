// =====================================================================
// Centralized Safe Error Handler & 404 Handler
// ---------------------------------------------------------------------
// Ensures clients receive clean, predictable JSON error responses with
// zero stack traces, database details, or secrets exposed.
// =====================================================================

import { AppError } from '../utils/AppError.js'
import { logger } from '../utils/logger.js'

export const notFoundHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'))
}

export const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500
  let code = err.code || 'INTERNAL_ERROR'
  let message = err.isOperational ? err.message : 'An unexpected error occurred.'

  // Handle MongoDB duplicate key errors cleanly.
  if (err?.code === 11000) {
    statusCode = 409
    code = 'DUPLICATE_RESOURCE'
    message = 'A record with that unique value already exists.'
  }

  // Handle malformed ObjectId casts.
  if (err?.name === 'CastError') {
    statusCode = 400
    code = 'INVALID_ID'
    message = 'Invalid resource identifier.'
  }

  // Handle Mongoose schema validation errors.
  if (err?.name === 'ValidationError') {
    statusCode = 400
    code = 'VALIDATION_ERROR'
    message = 'Request failed data validation.'
  }

  // Handle CORS origin rejection.
  if (err?.message === 'Not allowed by CORS') {
    statusCode = 403
    code = 'CORS_FORBIDDEN'
    message = 'Origin not allowed.'
  }

  logger.error('Request error', {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    code,
    errorMessage: err.message
  })

  res.status(statusCode).json({
    success: false,
    code,
    message
  })
}
