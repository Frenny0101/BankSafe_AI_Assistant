// =====================================================================
// Starter Account Onboarding Service (Development Simulation Only)
// ---------------------------------------------------------------------
// Automatically creates a fictional INR savings account, masked debit
// card, and opening balance transaction for newly registered customers
// in non-production environments so the dashboard, cards, and transfer
// simulator work immediately after signup.
//
// SECURITY NOTE:
// - Never runs when NODE_ENV === 'production'.
// - Never stores full card numbers (only random last 4 digits).
// - Stores all amounts as validated integer paise (1 INR = 100 paise).
// - Idempotent: does nothing if the user already has an account.
// =====================================================================

import crypto from 'node:crypto'
import { Account, Card, Transaction } from '../models/index.js'
import { rupeesToPaise } from '../utils/money.js'

const STARTER_BALANCE_INR = 25000
const STARTER_CARD_LIMIT_INR = 10000

const generateAccountNumber = async () => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const suffix = crypto.randomInt(10000000, 99999999).toString()
    const candidate = `BSF${suffix}`
    const exists = await Account.exists({ accountNumber: candidate })
    if (!exists) return candidate
  }
  return `BSF${Date.now().toString().slice(-8)}`
}

export const provisionStarterAccountForUser = async (userId) => {
  if (process.env.NODE_ENV === 'production' || process.env.NODE_ENV === 'test') {
    return null
  }

  const existingAccount = await Account.findOne({ userId })
  if (existingAccount) {
    return { account: existingAccount, created: false }
  }

  const accountNumber = await generateAccountNumber()
  const account = await Account.create({
    userId,
    accountNumber,
    accountType: 'savings',
    balanceInPaise: rupeesToPaise(STARTER_BALANCE_INR),
    currency: 'INR',
    status: 'active'
  })

  const lastFourDigits = crypto.randomInt(1000, 9999).toString()
  const card = await Card.create({
    userId,
    accountId: account._id,
    lastFourDigits,
    cardStatus: 'active',
    transactionLimitInPaise: rupeesToPaise(STARTER_CARD_LIMIT_INR)
  })

  const referenceId = `OPEN-${crypto.randomBytes(6).toString('hex').toUpperCase()}`
  await Transaction.create({
    accountId: account._id,
    referenceId,
    transactionType: 'credit',
    amountInPaise: rupeesToPaise(STARTER_BALANCE_INR),
    status: 'completed',
    description: 'Opening Simulated INR Balance'
  })

  return { account, card, created: true }
}
