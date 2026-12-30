// =====================================================================
// Integer Paise Money Helpers
// ---------------------------------------------------------------------
// Financial amounts MUST be stored as integer minor units (paise) to
// avoid floating-point rounding bugs (e.g. 0.1 + 0.2 !== 0.3).
// 1 INR = 100 paise.
// =====================================================================

export const isValidIntegerPaise = (value) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0

export const rupeesToPaise = (rupees) => {
  const num = Number(rupees)
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('Amount must be a non-negative finite number.')
  }
  const paise = Math.round(num * 100)
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Amount exceeds safe integer range.')
  }
  return paise
}

export const paiseToRupees = (paise) => {
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Paise value must be a safe integer.')
  }
  return (paise / 100).toFixed(2)
}
