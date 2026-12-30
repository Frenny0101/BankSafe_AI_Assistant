// =====================================================================
// Rate Limiting Middleware
// ---------------------------------------------------------------------
// Limits request bursts to slow down brute-force login attempts and
// API abuse. Relaxes limits automatically during automated tests.
// =====================================================================

import rateLimit from 'express-rate-limit'
import { env } from '../config/env.js'

const isTest = env.NODE_ENV === 'test'

export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 10000 : 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please try again later.'
  }
})

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest ? 10000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'AUTH_RATE_LIMITED',
    message: 'Too many authentication attempts. Please try again later.'
  }
})
