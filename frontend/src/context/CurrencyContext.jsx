// =====================================================================
// BankSafe AI — Currency Context (UI Display Preference Only)
// ---------------------------------------------------------------------
// IMPORTANT:
// - The Express backend and MongoDB ALWAYS store monetary amounts as
//   validated integer paise in INR (1 INR = 100 paise).
// - This context ONLY converts amounts for display purposes in the UI
//   using clearly labeled, simulated/indicative reference exchange rates.
// - Never use frontend FX conversion for real settlement or authorization.
// =====================================================================

import { createContext, useContext, useMemo, useState } from 'react'

export const SUPPORTED_CURRENCIES = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', locale: 'en-IN', rateFromInr: 1, decimals: 2 },
  { code: 'USD', name: 'US Dollar', symbol: '$', locale: 'en-US', rateFromInr: 0.012, decimals: 2 },
  { code: 'EUR', name: 'Euro', symbol: '€', locale: 'en-IE', rateFromInr: 0.011, decimals: 2 },
  { code: 'GBP', name: 'British Pound', symbol: '£', locale: 'en-GB', rateFromInr: 0.0094, decimals: 2 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED', locale: 'en-AE', rateFromInr: 0.044, decimals: 2 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', locale: 'en-SG', rateFromInr: 0.016, decimals: 2 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', locale: 'ja-JP', rateFromInr: 1.8, decimals: 0 }
]

const CURRENCY_MAP = Object.fromEntries(SUPPORTED_CURRENCIES.map((c) => [c.code, c]))
const STORAGE_KEY = 'banksafe_display_currency'

const readInitialCurrency = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && CURRENCY_MAP[saved]) return saved
  } catch {
    // Ignore storage access errors (e.g., private browsing restrictions)
  }
  return 'INR'
}

export const getCurrencyMeta = (code = 'INR') => CURRENCY_MAP[code] || CURRENCY_MAP.INR

/**
 * Convert an amount between any two supported currencies using INR as the base.
 * Example: convertAmount(1000, 'INR', 'USD') -> 12
 *          convertAmount(10, 'USD', 'INR')   -> 833.33...
 */
export const convertAmount = (amount, fromCode = 'INR', toCode = 'INR') => {
  const numeric = Number(amount)
  if (!Number.isFinite(numeric)) return 0
  const from = getCurrencyMeta(fromCode)
  const to = getCurrencyMeta(toCode)
  if (from.code === to.code) return numeric
  const amountInInr = numeric / from.rateFromInr
  return amountInInr * to.rateFromInr
}

/**
 * Get the indicative unit exchange rate: 1 fromCode = X toCode.
 */
export const getExchangeRate = (fromCode = 'INR', toCode = 'USD') => {
  return convertAmount(1, fromCode, toCode)
}

/**
 * Format an amount (already in `sourceCurrency`, defaulting to INR) into `targetCurrency`.
 */
export const formatCurrencyValue = (
  amount,
  targetCode = 'INR',
  { sourceCode = 'INR', signed = false, compact = false, decimals } = {}
) => {
  const target = getCurrencyMeta(targetCode)
  const converted = convertAmount(amount, sourceCode, target.code)
  const absValue = Math.abs(converted)

  const fractionDigits = decimals !== undefined ? decimals : compact ? 0 : target.decimals
  const formatted = new Intl.NumberFormat(target.locale, {
    style: 'currency',
    currency: target.code,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
    ...(compact ? { notation: 'compact', compactDisplay: 'short' } : {})
  }).format(absValue)

  if (signed) {
    return `${converted >= 0 ? '+' : '-'}${formatted}`
  }
  return converted < 0 ? `-${formatted}` : formatted
}

const CurrencyContext = createContext(null)

export const CurrencyProvider = ({ children }) => {
  const [currency, setCurrencyState] = useState(readInitialCurrency)

  const setCurrency = (code) => {
    if (!CURRENCY_MAP[code]) return
    setCurrencyState(code)
    try {
      localStorage.setItem(STORAGE_KEY, code)
    } catch {
      // Non-fatal UI preference failure
    }
  }

  const value = useMemo(() => {
    const meta = getCurrencyMeta(currency)
    return {
      currency,
      currencyMeta: meta,
      currencies: SUPPORTED_CURRENCIES,
      setCurrency,
      convertAmount: (amount, fromCode = 'INR', toCode = currency) =>
        convertAmount(amount, fromCode, toCode),
      getExchangeRate: (fromCode = 'INR', toCode = currency) =>
        getExchangeRate(fromCode, toCode),
      formatMoney: (amountInInr, options = {}) =>
        formatCurrencyValue(amountInInr, options.currency || currency, options)
    }
  }, [currency])

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

export const useCurrency = () => {
  const ctx = useContext(CurrencyContext)
  if (!ctx) {
    throw new Error('useCurrency must be used within a CurrencyProvider')
  }
  return ctx
}
