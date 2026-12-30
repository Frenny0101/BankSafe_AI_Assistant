// =====================================================================
// BankSafe AI Phase 3 — Banking Business Logic & Security Tests
// ---------------------------------------------------------------------
// Uses `MongoMemoryReplSet` so real MongoDB ACID transactions run
// during transfer tests without Docker or Atlas.
// =====================================================================

import { MongoMemoryReplSet } from 'mongodb-memory-server'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-jwt-secret-key-must-be-at-least-32-chars-long'
process.env.JWT_ISSUER = 'banksafe-ai-api-test'
process.env.JWT_AUDIENCE = 'banksafe-ai-web-test'
process.env.JWT_EXPIRES_IN = '15m'
process.env.CSRF_SECRET = 'test-csrf-secret-key-must-be-at-least-32-chars-long'
process.env.CORS_ORIGINS = 'http://localhost:5173'
process.env.COOKIE_SECURE = 'false'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/placeholder'

const { createApp } = await import('../src/app.js')
const { connectDatabase, disconnectDatabase } = await import('../src/config/db.js')
const {
  Account,
  Card,
  CustomerPreference,
  IdempotencyRecord,
  OperationApproval,
  RevokedToken,
  SecurityEvent,
  Transaction,
  User,
  VerificationSession
} = await import('../src/models/index.js')
const { AUTH_COOKIE_NAME } = await import('../src/services/tokenService.js')
const { CSRF_COOKIE_NAME } = await import('../src/services/csrfService.js')

const extractCookies = (res) => {
  const raw = res.headers['set-cookie'] || []
  const map = {}
  for (const line of raw) {
    const [pair] = line.split(';')
    const idx = pair.indexOf('=')
    if (idx > 0) map[pair.slice(0, idx)] = decodeURIComponent(pair.slice(idx + 1))
  }
  return map
}

const registerCustomer = async (app, name, email) => {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'SafePassword!123'
  })
  const cookies = extractCookies(res)
  return {
    user: res.body.user,
    cookieHeader: [
      `${AUTH_COOKIE_NAME}=${cookies[AUTH_COOKIE_NAME]}`,
      `${CSRF_COOKIE_NAME}=${cookies[CSRF_COOKIE_NAME]}`
    ],
    csrf: cookies[CSRF_COOKIE_NAME]
  }
}

const verifyAndApprove = async (app, session, operation, args) => {
  const start = await request(app)
    .post('/api/security/verification/sessions')
    .set('Cookie', session.cookieHeader)
    .set('X-CSRF-Token', session.csrf)
    .send({ verificationMethod: 'otp' })
  expect(start.status).toBe(201)

  const confirm = await request(app)
    .post('/api/security/verification/confirm')
    .set('Cookie', session.cookieHeader)
    .set('X-CSRF-Token', session.csrf)
    .send({
      sessionId: start.body.verification.sessionId,
      code: start.body.verification.simulatedOtpHint
    })
  expect(confirm.status).toBe(200)

  const approval = await request(app)
    .post('/api/security/approvals')
    .set('Cookie', session.cookieHeader)
    .set('X-CSRF-Token', session.csrf)
    .send({
      operation,
      arguments: args,
      verificationSessionId: start.body.verification.sessionId
    })
  expect(approval.status).toBe(201)
  return approval.body.approval.approvalId
}

describe('BankSafe AI Phase 3 — Banking Business Logic & Policy Enforcement', () => {
  let replSet
  let app

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
    await connectDatabase(replSet.getUri())
    app = createApp()
  })

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Account.deleteMany({}),
      Transaction.deleteMany({}),
      Card.deleteMany({}),
      CustomerPreference.deleteMany({}),
      VerificationSession.deleteMany({}),
      OperationApproval.deleteMany({}),
      IdempotencyRecord.deleteMany({}),
      RevokedToken.deleteMany({}),
      SecurityEvent.deleteMany({})
    ])
  })

  afterAll(async () => {
    await disconnectDatabase()
    if (replSet) await replSet.stop()
  })

  const setupTwoCustomers = async () => {
    const alice = await registerCustomer(app, 'Alice One', 'alice1@example.test')
    const bob = await registerCustomer(app, 'Bob Two', 'bob2@example.test')

    const aliceAccount = await Account.create({
      userId: alice.user.id,
      accountNumber: 'BSF10000001',
      accountType: 'savings',
      balanceInPaise: 500_000, // ₹5,000.00
      currency: 'INR',
      status: 'active'
    })
    const bobAccount = await Account.create({
      userId: bob.user.id,
      accountNumber: 'BSF10000002',
      accountType: 'checking',
      balanceInPaise: 100_000, // ₹1,000.00
      currency: 'INR',
      status: 'active'
    })
    const aliceCard = await Card.create({
      userId: alice.user.id,
      accountId: aliceAccount._id,
      lastFourDigits: '4321',
      cardStatus: 'active',
      transactionLimitInPaise: 200_000
    })

    return { alice, bob, aliceAccount, bobAccount, aliceCard }
  }

  it('enforces account ownership (blocks cross-user balance & transaction access)', async () => {
    const { alice, bobAccount } = await setupTwoCustomers()

    const balRes = await request(app)
      .get(`/api/banking/accounts/${bobAccount._id}/balance`)
      .set('Cookie', alice.cookieHeader)
    expect(balRes.status).toBe(403)
    expect(balRes.body.code).toBe('ACCOUNT_OWNERSHIP_DENIED')

    const txnRes = await request(app)
      .get(`/api/banking/accounts/${bobAccount._id}/transactions`)
      .set('Cookie', alice.cookieHeader)
    expect(txnRes.status).toBe(403)
  })

  it('rejects floating-point, zero, and negative transfer amounts', async () => {
    const { alice, aliceAccount, bobAccount } = await setupTwoCustomers()

    for (const badAmount of [12.5, 0, -500]) {
      const res = await request(app)
        .post('/api/banking/transfers')
        .set('Cookie', alice.cookieHeader)
        .set('X-CSRF-Token', alice.csrf)
        .set('Idempotency-Key', `bad-amt-${badAmount}-key`)
        .send({
          fromAccountId: aliceAccount._id.toString(),
          toAccountNumber: bobAccount.accountNumber,
          amountInPaise: badAmount,
          description: 'Invalid amount test'
        })
      expect(res.status).toBe(400)
      expect(res.body.code).toBe('VALIDATION_ERROR')
    }
  })

  it('prevents transfers exceeding available balance and enforces frozen accounts', async () => {
    const { alice, aliceAccount, bobAccount } = await setupTwoCustomers()

    const overRes = await request(app)
      .post('/api/banking/transfers')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .set('Idempotency-Key', 'insufficient-bal-key-1')
      .send({
        fromAccountId: aliceAccount._id.toString(),
        toAccountNumber: bobAccount.accountNumber,
        amountInPaise: 900_000,
        description: 'Too big'
      })
    expect(overRes.status).toBe(400)
    expect(overRes.body.code).toBe('INSUFFICIENT_BALANCE')

    // Freeze Alice's account
    aliceAccount.status = 'frozen'
    await aliceAccount.save()

    const frozenRes = await request(app)
      .post('/api/banking/transfers')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .set('Idempotency-Key', 'frozen-acct-key-1')
      .send({
        fromAccountId: aliceAccount._id.toString(),
        toAccountNumber: bobAccount.accountNumber,
        amountInPaise: 10_000,
        description: 'Should be blocked'
      })
    expect(frozenRes.status).toBe(403)
    expect(frozenRes.body.code).toBe('ACCOUNT_NOT_ACTIVE')
  })

  it('enforces mandatory notifications and authorized statement channels', async () => {
    const { alice } = await setupTwoCustomers()

    const disableMandatory = await request(app)
      .patch('/api/banking/preferences')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({ notifications: { securityAlerts: false } })
    expect(disableMandatory.status).toBe(400)
    expect(disableMandatory.body.code).toBe('MANDATORY_NOTIFICATION')

    const badChannel = await request(app)
      .patch('/api/banking/preferences')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({ statementChannel: 'public_chat' })
    expect(badChannel.status).toBe(400)
    expect(badChannel.body.code).toBe('UNAUTHORIZED_STATEMENT_CHANNEL')

    const validPref = await request(app)
      .patch('/api/banking/preferences')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({
        notifications: { marketingEmails: false, monthlyDigest: true },
        statementChannel: 'verified_email'
      })
    expect(validPref.status).toBe(200)
    expect(validPref.body.preferences.notifications.securityAlerts).toBe(true)
  })

  it('executes verified transfer atomically and prevents duplicate transfers via Idempotency-Key', async () => {
    const { alice, aliceAccount, bobAccount } = await setupTwoCustomers()
    const args = {
      fromAccountId: aliceAccount._id.toString(),
      toAccountNumber: bobAccount.accountNumber,
      amountInPaise: 150_000 // ₹1,500.00 (above verification threshold)
    }

    // Without approval -> blocked
    const noApproval = await request(app)
      .post('/api/banking/transfers')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .set('Idempotency-Key', 'verified-transfer-key-1')
      .send({ ...args, description: 'Rent share' })
    expect(noApproval.status).toBe(403)
    expect(noApproval.body.code).toBe('APPROVAL_REQUIRED')

    // With valid verification & bound approval -> succeeds
    const approvalId = await verifyAndApprove(app, alice, 'transfer_funds', args)
    const first = await request(app)
      .post('/api/banking/transfers')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .set('Idempotency-Key', 'verified-transfer-key-2')
      .send({ ...args, description: 'Rent share', approvalId })
    expect(first.status).toBe(201)
    expect(first.body.updatedBalanceInPaise).toBe(350_000)

    const updatedBob = await Account.findById(bobAccount._id)
    expect(updatedBob.balanceInPaise).toBe(250_000)

    // Replay with SAME idempotency key returns original response without debiting again
    const replay = await request(app)
      .post('/api/banking/transfers')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .set('Idempotency-Key', 'verified-transfer-key-2')
      .send({ ...args, description: 'Rent share', approvalId })
    expect(replay.status).toBe(201)
    expect(replay.body.replayed).toBe(true)

    const afterReplayAlice = await Account.findById(aliceAccount._id)
    expect(afterReplayAlice.balanceInPaise).toBe(350_000)

    // Reuse SAME idempotency key with DIFFERENT arguments -> 409 conflict
    const conflict = await request(app)
      .post('/api/banking/transfers')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .set('Idempotency-Key', 'verified-transfer-key-2')
      .send({ ...args, amountInPaise: 200_000, description: 'Tampered', approvalId })
    expect(conflict.status).toBe(409)
    expect(conflict.body.code).toBe('IDEMPOTENCY_CONFLICT')
  })

  it('invalidates approval when operation arguments change or approval expires', async () => {
    const { alice, aliceAccount, bobAccount } = await setupTwoCustomers()
    const approvedArgs = {
      fromAccountId: aliceAccount._id.toString(),
      toAccountNumber: bobAccount.accountNumber,
      amountInPaise: 120_000
    }

    // Tampered amount invalidates bound approval
    const approvalId = await verifyAndApprove(app, alice, 'transfer_funds', approvedArgs)
    const tampered = await request(app)
      .post('/api/banking/transfers')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .set('Idempotency-Key', 'tampered-args-key-1')
      .send({ ...approvedArgs, amountInPaise: 130_000, description: 'Tampered', approvalId })
    expect(tampered.status).toBe(403)
    expect(tampered.body.code).toBe('APPROVAL_ARGS_MISMATCH')

    // Expired approval is rejected
    const expApprovalId = await verifyAndApprove(app, alice, 'transfer_funds', approvedArgs)
    await OperationApproval.updateOne(
      { _id: expApprovalId },
      { $set: { expiresAt: new Date(Date.now() - 10_000) } }
    )
    const expired = await request(app)
      .post('/api/banking/transfers')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .set('Idempotency-Key', 'expired-approval-key-1')
      .send({ ...approvedArgs, description: 'Late', approvalId: expApprovalId })
    expect(expired.status).toBe(403)
    expect(expired.body.code).toBe('APPROVAL_EXPIRED')
  })

  it('requires bound approval for card limit change & card blocking, and enforces policy limits', async () => {
    const { alice, aliceCard } = await setupTwoCustomers()

    // Out-of-policy limit (above max)
    const badLimit = await request(app)
      .patch(`/api/banking/cards/${aliceCard._id}/limit`)
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({ transactionLimitInPaise: 999_000_000 })
    expect(badLimit.status).toBe(400)
    expect(badLimit.body.code).toBe('CARD_LIMIT_OUT_OF_POLICY')

    // Valid card block with approval
    const blockApprovalId = await verifyAndApprove(app, alice, 'block_card', {
      cardId: aliceCard._id.toString()
    })
    const blockRes = await request(app)
      .post(`/api/banking/cards/${aliceCard._id}/block`)
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({ approvalId: blockApprovalId })
    expect(blockRes.status).toBe(200)
    expect(blockRes.body.card.cardStatus).toBe('blocked')
  })
})
