// =====================================================================
// Sanitized Structured Logger
// ---------------------------------------------------------------------
// Automatically redacts passwords, tokens, cookies, card numbers, and
// secrets before printing so audit/application logs stay safe.
// =====================================================================

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|cookie|authorization|cardnumber|cvv|pin|otp|hash/i

const sanitizeValue = (value, depth = 0) => {
  if (depth > 4) return '[TRUNCATED]'
  if (value === null || value === undefined) return value
  if (typeof value === 'string') {
    return value.length > 500 ? `${value.slice(0, 500)}…` : value
  }
  if (typeof value !== 'object') return value
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1))
  }

  const clean = {}
  for (const [key, val] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      clean[key] = '[REDACTED]'
    } else {
      clean[key] = sanitizeValue(val, depth + 1)
    }
  }
  return clean
}

const emit = (level, message, meta = {}) => {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(Object.keys(meta).length > 0 ? { meta: sanitizeValue(meta) } : {})
  }
  const line = JSON.stringify(entry)
  if (level === 'error') {
    console.error(line)
  } else {
    console.log(line)
  }
}

export const logger = {
  info: (message, meta) => emit('info', message, meta),
  warn: (message, meta) => emit('warn', message, meta),
  error: (message, meta) => emit('error', message, meta)
}
