// =====================================================================
// BankSafe AI — Currency Converter Widget
// ---------------------------------------------------------------------
// Allows customers to convert amounts between INR, USD, EUR, GBP, AED,
// SGD, and JPY (and vice versa) using simulated reference rates.
// =====================================================================

import { useState } from 'react'
import { ArrowLeftRight, RefreshCw } from 'lucide-react'
import { Card, Input, Label, Select, Badge, Button } from './ui'
import {
  SUPPORTED_CURRENCIES,
  convertAmount,
  formatCurrencyValue,
  getExchangeRate,
  useCurrency
} from '../context/CurrencyContext'

export const CurrencyConverter = () => {
  const { currency, setCurrency } = useCurrency()
  const [amount, setAmount] = useState('1000')
  const [fromCurrency, setFromCurrency] = useState('INR')
  const [toCurrency, setToCurrency] = useState('USD')

  const numericAmount = parseFloat(amount)
  const isValid = Number.isFinite(numericAmount) && numericAmount >= 0
  const converted = isValid ? convertAmount(numericAmount, fromCurrency, toCurrency) : 0
  const unitRate = getExchangeRate(fromCurrency, toCurrency)

  const handleSwap = () => {
    setFromCurrency(toCurrency)
    setToCurrency(fromCurrency)
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold text-navy-900">Currency Converter</h3>
          <p className="text-xs text-slate-500">
            Convert INR to USD, EUR, GBP &amp; more (simulated rates)
          </p>
        </div>
        <Badge variant="info">Base: INR</Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-12 sm:items-end">
        <div className="sm:col-span-4">
          <Label htmlFor="fx-amount">Amount</Label>
          <Input
            id="fx-amount"
            type="number"
            min="0"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="1000"
          />
        </div>

        <div className="sm:col-span-3">
          <Label htmlFor="fx-from">From</Label>
          <Select
            id="fx-from"
            value={fromCurrency}
            onChange={(e) => setFromCurrency(e.target.value)}
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </Select>
        </div>

        <div className="flex justify-center sm:col-span-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handleSwap}
            title="Swap currencies"
            aria-label="Swap currencies"
            className="w-full"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="sm:col-span-3">
          <Label htmlFor="fx-to">To</Label>
          <Select
            id="fx-to"
            value={toCurrency}
            onChange={(e) => setToCurrency(e.target.value)}
          >
            {SUPPORTED_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Converted Estimate
          </p>
          <p className="mt-1 text-2xl font-bold text-navy-900">
            {isValid
              ? formatCurrencyValue(converted, toCurrency, { sourceCode: toCurrency })
              : '—'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            1 {fromCurrency} ≈ {unitRate.toFixed(unitRate < 0.1 ? 4 : 2)} {toCurrency}
          </p>
        </div>

        {currency !== toCurrency && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => setCurrency(toCurrency)}
            className="shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Show Portal in {toCurrency}
          </Button>
        )}
      </div>

      <p className="mt-3 text-[11px] text-slate-400">
        Educational demo rates only. Not live FX execution. Backend accounts remain stored in INR
        (integer paise).
      </p>
    </Card>
  )
}
