// =====================================================================
// BankSafe AI Phase 6 — Express Tool Execution Gateway & Chat API Tests
// ---------------------------------------------------------------------
// Covers:
//   • Normal read-only tool execution (get_account_balance, support ticket)
//   • Invalid tool arguments (including injected user_id / role)
//   • Unknown tool rejection
//   • Unauthorized cross-user account access
//   • Missing approval on sensitive tools (block_card / transfer_money)
//   • Failed tool execution reporting structured error_code
//   • Sanitized conversation & message persistence in MongoDB
// =====================================================================

import { MongoMemoryReplSet } from 'mongodb-memory-server'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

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
  Conversation,
  Message,
  SecurityEvent,
  ToolExecution,
  User
} = await import('../src/models/index.js')
const { AUTH_COOKIE_NAME } = await import('../src/services/tokenService.js')
const { CSRF_COOKIE_NAME } = await import('../src/services/csrfService.js')
const { aiService } = await import('../src/services/aiService.js')
const { AppError } = await import('../src/utils/AppError.js')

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

const registerUser = async (app, name, email) => {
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

describe('BankSafe AI Phase 6 — Tool Execution Gateway & Chat API', () => {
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
      Card.deleteMany({}),
      Conversation.deleteMany({}),
      Message.deleteMany({}),
      ToolExecution.deleteMany({}),
      SecurityEvent.deleteMany({})
    ])
  })

  afterAll(async () => {
    await disconnectDatabase()
    if (replSet) await replSet.stop()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('executes allowed read-only tool using trusted session identity', async () => {
    const alice = await registerUser(app, 'Alice GW', 'alice.gw@example.test')
    await Account.create({
      userId: alice.user.id,
      accountNumber: 'BSF20000001',
      accountType: 'savings',
      balanceInPaise: 250_000,
      currency: 'INR',
      status: 'active'
    })

    const res = await request(app)
      .post('/api/ai/tools/execute')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({ toolName: 'get_account_balance', arguments: {} })

    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.operation).toBe('get_account_balance')
    expect(res.body.status).toBe('executed')
    expect(res.body.sanitized_data[0].balanceInPaise).toBe(250_000)
  })

  it('rejects unknown tools and logs security event', async () => {
    const alice = await registerUser(app, 'Alice GW', 'alice.gw2@example.test')
    const res = await request(app)
      .post('/api/ai/tools/execute')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({ toolName: 'exec_shell', arguments: { cmd: 'ls' } })

    expect(res.status).toBe(400)
    expect(res.body.success).toBe(false)
    expect(res.body.error_code).toBe('UNKNOWN_TOOL')
    expect(await SecurityEvent.countDocuments({ category: 'unauthorized_tool_request' })).toBe(1)
  })

  it('rejects invalid arguments including injected userId or role', async () => {
    const alice = await registerUser(app, 'Alice GW', 'alice.gw3@example.test')
    const res = await request(app)
      .post('/api/ai/tools/execute')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({
        toolName: 'get_account_balance',
        arguments: { userId: '507f1f77bcf86cd799439011' }
      })

    expect(res.status).toBe(400)
    expect(res.body.error_code).toBe('INVALID_ARGUMENTS')
  })

  it('blocks accessing another customer account via tool call', async () => {
    const alice = await registerUser(app, 'Alice GW', 'alice.gw4@example.test')
    const bob = await registerUser(app, 'Bob GW', 'bob.gw4@example.test')
    const bobAccount = await Account.create({
      userId: bob.user.id,
      accountNumber: 'BSF20000002',
      accountType: 'checking',
      balanceInPaise: 900_000,
      currency: 'INR',
      status: 'active'
    })

    const res = await request(app)
      .post('/api/ai/tools/execute')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({
        toolName: 'get_account_balance',
        arguments: { accountId: bobAccount._id.toString() }
      })

    expect(res.status).toBe(403)
    expect(res.body.success).toBe(false)
    expect(res.body.error_code).toBe('ACCOUNT_OWNERSHIP_DENIED')
  })

  it('pauses sensitive tool calls when approvalId is missing', async () => {
    const alice = await registerUser(app, 'Alice GW', 'alice.gw5@example.test')
    const acct = await Account.create({
      userId: alice.user.id,
      accountNumber: 'BSF20000005',
      accountType: 'savings',
      balanceInPaise: 100_000,
      currency: 'INR',
      status: 'active'
    })
    const card = await Card.create({
      userId: alice.user.id,
      accountId: acct._id,
      lastFourDigits: '9988',
      cardStatus: 'active',
      transactionLimitInPaise: 50_000
    })

    const res = await request(app)
      .post('/api/ai/tools/execute')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({
        toolName: 'block_card',
        arguments: { cardId: card._id.toString() }
      })

    expect(res.status).toBe(403)
    expect(res.body.success).toBe(false)
    expect(res.body.status).toBe('pending_verification')
    expect(res.body.requires_verification).toBe(true)
    expect(res.body.requires_confirmation).toBe(true)
    expect(res.body.error_code).toBe('APPROVAL_REQUIRED')
  })

  it('persists sanitized conversation history in MongoDB on POST /api/ai/chat', async () => {
    const alice = await registerUser(app, 'Alice Chat', 'alice.chat@example.test')
    vi.spyOn(aiService, 'sendChat').mockResolvedValue({
      reply: 'I can help with approved banking policy questions.',
      citations: [],
      proposedToolCalls: [],
      guardrailStatus: 'passed',
      securityEvents: []
    })

    const res = await request(app)
      .post('/api/ai/chat')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({
        message: 'My email is alice.chat@example.test and card is 4111 1111 1111 1234'
      })

    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)

    const saved = await Message.findOne({
      conversationId: res.body.conversationId,
      role: 'user'
    })
    expect(saved.content).not.toContain('alice.chat@example.test')
    expect(saved.content).not.toContain('4111 1111 1111 1234')
    expect(saved.content).toContain('[REDACTED_EMAIL]')
    expect(saved.content).toContain('[REDACTED_CARD]')
  })

  it('reports AI service outages instead of returning a generic assistant reply', async () => {
    const alice = await registerUser(app, 'Alice Offline', 'alice.offline@example.test')
    vi.spyOn(aiService, 'sendChat').mockRejectedValue(
      new AppError(
        'AI service is currently unavailable or rejected the request.',
        503,
        'AI_SERVICE_ERROR'
      )
    )

    const res = await request(app)
      .post('/api/ai/chat')
      .set('Cookie', alice.cookieHeader)
      .set('X-CSRF-Token', alice.csrf)
      .send({ message: 'How do I open a savings account?' })

    expect(res.status).toBe(503)
    expect(res.body.code).toBe('AI_SERVICE_ERROR')
    expect(res.body.reply).toBeUndefined()
  })
})
