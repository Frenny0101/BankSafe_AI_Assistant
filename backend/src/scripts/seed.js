// =====================================================================
// Development-Only Seed Script (Fictional Synthetic Data)
// ---------------------------------------------------------------------
// Refuses to run in production. Creates clearly fictional customers,
// accounts (integer paise), masked cards (last 4 digits only), and
// sample transactions for local development and manual testing.
//
// Usage:
//   npm run seed
// =====================================================================

import dotenv from 'dotenv'
import { connectDatabase, disconnectDatabase } from '../config/db.js'
import { Account, Card, Transaction, User } from '../models/index.js'
import { hashPassword } from '../services/passwordService.js'
import { logger } from '../utils/logger.js'
import { rupeesToPaise } from '../utils/money.js'

dotenv.config()

if (process.env.NODE_ENV === 'production') {
  logger.error('Refusing to run development seed script in production!')
  process.exit(1)
}

const seed = async () => {
  const mongoUri = process.env.MONGODB_URI
  if (!mongoUri) {
    logger.error('MONGODB_URI is required in .env to run the seed script.')
    process.exit(1)
  }

  // Never hardcode a production password; require env or clearly demo-only fallback.
  const demoPassword = process.env.SEED_DEFAULT_PASSWORD
  if (!demoPassword || demoPassword.length < 8) {
    logger.error('Set SEED_DEFAULT_PASSWORD (8+ chars) in backend/.env before seeding.')
    process.exit(1)
  }

  await connectDatabase(mongoUri)

  try {
    const passwordHash = await hashPassword(demoPassword)

    const fictionalUsers = [
      {
        name: 'Alice Demo',
        email: 'alice.demo@example.test',
        accountNumber: 'BSF00010001',
        accountType: 'savings',
        balanceRupees: 12458.73,
        lastFourDigits: '7731',
        cardLimitRupees: 10000
      },
      {
        name: 'Raj Demo',
        email: 'raj.demo@example.test',
        accountNumber: 'BSF00010002',
        accountType: 'checking',
        balanceRupees: 8540.5,
        lastFourDigits: '8904',
        cardLimitRupees: 15000
      }
    ]

    for (const entry of fictionalUsers) {
      let user = await User.findOne({ email: entry.email })
      if (!user) {
        user = await User.create({
          name: entry.name,
          email: entry.email,
          passwordHash,
          role: 'customer',
          isActive: true
        })
      }

      let account = await Account.findOne({ accountNumber: entry.accountNumber })
      if (!account) {
        account = await Account.create({
          userId: user._id,
          accountNumber: entry.accountNumber,
          accountType: entry.accountType,
          balanceInPaise: rupeesToPaise(entry.balanceRupees),
          currency: 'INR',
          status: 'active'
        })
      }

      const existingCard = await Card.findOne({
        accountId: account._id,
        lastFourDigits: entry.lastFourDigits
      })
      if (!existingCard) {
        await Card.create({
          userId: user._id,
          accountId: account._id,
          lastFourDigits: entry.lastFourDigits,
          cardStatus: 'active',
          transactionLimitInPaise: rupeesToPaise(entry.cardLimitRupees)
        })
      }

      const sampleTransactions = [
        {
          referenceId: `SEED-${entry.accountNumber}-001`,
          transactionType: 'credit',
          amountInPaise: rupeesToPaise(42000),
          status: 'completed',
          description: 'Fictional salary deposit'
        },
        {
          referenceId: `SEED-${entry.accountNumber}-002`,
          transactionType: 'debit',
          amountInPaise: rupeesToPaise(845.5),
          status: 'completed',
          description: 'Fictional grocery purchase'
        }
      ]

      for (const txn of sampleTransactions) {
        await Transaction.updateOne(
          { referenceId: txn.referenceId },
          { $setOnInsert: { accountId: account._id, ...txn } },
          { upsert: true }
        )
      }
    }

    logger.info('Development seed complete (fictional synthetic data only).')
  } finally {
    await disconnectDatabase()
  }
}

seed().catch((err) => {
  logger.error('Seed script failed', { errorMessage: err.message })
  process.exit(1)
})
