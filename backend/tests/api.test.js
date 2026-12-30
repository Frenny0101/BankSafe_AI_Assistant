// =====================================================================
// BankSafe AI Backend — Vitest + Supertest Security & Functional Tests
// ---------------------------------------------------------------------
// Uses `mongodb-memory-server` so tests run cleanly in isolation
// without requiring Docker or a live MongoDB Atlas cluster.
// =====================================================================

import jwt from 'jsonwebtoken'
import { MongoMemoryServer } from 'mongodb-memory-server'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

// Configure isolated test environment BEFORE importing app/env.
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
  RevokedToken,
  SecurityEvent,
  User
} = await import('../src/models/index.js')
const { hashPassword } = await import('../src/services/passwordService.js')
const { AUTH_COOKIE_NAME } = await import('../src/services/tokenService.js')
const { CSRF_COOKIE_NAME } = await import('../src/services/csrfService.js')

const extractCookies = (res) => {
  const raw = res.headers['set-cookie'] || []
  const map = {}
  for (const line of raw) {
    const [pair] = line.split(';')
    const idx = pair.indexOf('=')
    if (idx > 0) {
      map[pair.slice(0, idx)] = decodeURIComponent(pair.slice(idx + 1))
    }
  }
  return { raw, map }
}

describe('BankSafe AI Phase 2 Backend — Functional & Security Suite', () => {
  let mongoServer
  let app

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create()
    await connectDatabase(mongoServer.getUri())
    app = createApp()
  })

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Account.deleteMany({}),
      RevokedToken.deleteMany({}),
      SecurityEvent.deleteMany({})
    ])
  })

  afterAll(async () => {
    await disconnectDatabase()
    if (mongoServer) await mongoServer.stop()
  })

  it('GET /api/health returns connected database status and security headers', async () => {
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.database).toBe('connected')
    expect(res.headers['x-powered-by']).toBeUndefined()
    expect(res.headers['x-content-type-options']).toBe('nosniff')
  })

  it('POST /api/auth/register creates a customer with HttpOnly JWT cookie and no leaked secrets', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Tester',
      email: 'alice@example.test',
      password: 'SafePassword!123'
    })

    expect(res.status).toBe(201)
    expect(res.body.success).toBe(true)
    expect(res.body.user.role).toBe('customer')
    expect(res.body.user.passwordHash).toBeUndefined()
    expect(res.body.token).toBeUndefined()

    const { raw, map } = extractCookies(res)
    expect(map[AUTH_COOKIE_NAME]).toBeTruthy()
    expect(map[CSRF_COOKIE_NAME]).toBeTruthy()
    const authCookieLine = raw.find((c) => c.startsWith(`${AUTH_COOKIE_NAME}=`))
    expect(authCookieLine).toMatch(/HttpOnly/i)
    expect(authCookieLine).toMatch(/SameSite=Lax/i)

    // Verify stored password is an Argon2id hash, never plaintext.
    const dbUser = await User.findOne({ email: 'alice@example.test' }).select('+passwordHash')
    expect(dbUser.passwordHash.startsWith('$argon2id$')).toBe(true)
  })

  it('rejects role manipulation / mass assignment on public registration', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Mallory',
      email: 'mallory@example.test',
      password: 'SafePassword!123',
      role: 'administrator'
    })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('VALIDATION_ERROR')
    const count = await User.countDocuments({ email: 'mallory@example.test' })
    expect(count).toBe(0)
  })

  it('blocks NoSQL operator injection attempts', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: { $ne: null },
        password: 'anything'
      })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('UNSAFE_INPUT')
  })

  it('logs in with valid credentials and rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Tester',
      email: 'bob@example.test',
      password: 'CorrectPassword!1'
    })

    const bad = await request(app).post('/api/auth/login').send({
      email: 'bob@example.test',
      password: 'WrongPassword!'
    })
    expect(bad.status).toBe(401)
    expect(bad.body.code).toBe('INVALID_CREDENTIALS')

    const good = await request(app).post('/api/auth/login').send({
      email: 'bob@example.test',
      password: 'CorrectPassword!1'
    })
    expect(good.status).toBe(200)
    expect(good.body.user.email).toBe('bob@example.test')
    expect(good.body.user.passwordHash).toBeUndefined()
  })

  it('rejects missing, malformed, and wrong-issuer JWTs on /api/auth/me', async () => {
    const noCookie = await request(app).get('/api/auth/me')
    expect(noCookie.status).toBe(401)

    const badCookie = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=not-a-valid-jwt`])
    expect(badCookie.status).toBe(401)
    expect(badCookie.body.code).toBe('INVALID_TOKEN')

    const wrongIssuerToken = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', jti: 'fake-jti' },
      process.env.JWT_SECRET,
      {
        algorithm: 'HS256',
        issuer: 'wrong-issuer',
        audience: process.env.JWT_AUDIENCE,
        expiresIn: '5m'
      }
    )
    const wrongIss = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${wrongIssuerToken}`])
    expect(wrongIss.status).toBe(401)
    expect(wrongIss.body.code).toBe('INVALID_TOKEN')
  })

  it('enforces CSRF protection and server-side logout invalidation', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Carol Tester',
      email: 'carol@example.test',
      password: 'StrongPassword!1'
    })
    const { map } = extractCookies(reg)
    const authCookie = `${AUTH_COOKIE_NAME}=${map[AUTH_COOKIE_NAME]}`
    const csrfCookie = `${CSRF_COOKIE_NAME}=${map[CSRF_COOKIE_NAME]}`

    // Missing CSRF header -> 403
    const noCsrf = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [authCookie, csrfCookie])
    expect(noCsrf.status).toBe(403)
    expect(noCsrf.body.code).toBe('CSRF_INVALID')

    // Tampered CSRF header -> 403
    const badCsrf = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [authCookie, csrfCookie])
      .set('X-CSRF-Token', 'tampered.token')
    expect(badCsrf.status).toBe(403)
    expect(badCsrf.body.code).toBe('CSRF_INVALID')

    // Valid CSRF token -> 200 logout
    const okLogout = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [authCookie, csrfCookie])
      .set('X-CSRF-Token', map[CSRF_COOKIE_NAME])
    expect(okLogout.status).toBe(200)

    // Replaying the old JWT cookie after logout MUST fail with 401 TOKEN_REVOKED
    const replay = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [authCookie])
    expect(replay.status).toBe(401)
    expect(replay.body.code).toBe('TOKEN_REVOKED')
  })

  it('blocks customers from accessing admin endpoints and logs violation', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Dave Customer',
      email: 'dave@example.test',
      password: 'StrongPassword!1'
    })
    const { map } = extractCookies(reg)
    const cookieHeader = [
      `${AUTH_COOKIE_NAME}=${map[AUTH_COOKIE_NAME]}`,
      `${CSRF_COOKIE_NAME}=${map[CSRF_COOKIE_NAME]}`
    ]

    const listRes = await request(app)
      .get('/api/admin/users')
      .set('Cookie', cookieHeader)
    expect(listRes.status).toBe(403)
    expect(listRes.body.code).toBe('FORBIDDEN')

    const eventCount = await SecurityEvent.countDocuments({
      category: 'access_control_violation'
    })
    expect(eventCount).toBe(1)
  })

  it('allows verified admin to list/update users and immediately blocks deactivated users', async () => {
    // Create admin directly in DB (simulating src/scripts/createAdmin.js).
    const adminHash = await hashPassword('AdminStrong!2026')
    await User.create({
      name: 'Dana Admin',
      email: 'dana@banksafe.test',
      passwordHash: adminHash,
      role: 'administrator',
      isActive: true
    })

    // Register a customer and keep their active session cookie.
    const custReg = await request(app).post('/api/auth/register').send({
      name: 'Eve Customer',
      email: 'eve@example.test',
      password: 'StrongPassword!1'
    })
    const custCookies = extractCookies(custReg).map
    const custId = custReg.body.user.id

    // Login as admin.
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'dana@banksafe.test',
      password: 'AdminStrong!2026'
    })
    expect(adminLogin.status).toBe(200)
    const adminCookies = extractCookies(adminLogin).map
    const adminCookieHeader = [
      `${AUTH_COOKIE_NAME}=${adminCookies[AUTH_COOKIE_NAME]}`,
      `${CSRF_COOKIE_NAME}=${adminCookies[CSRF_COOKIE_NAME]}`
    ]

    // Invalid ObjectId -> 400
    const badId = await request(app)
      .patch('/api/admin/users/not-a-valid-object-id')
      .set('Cookie', adminCookieHeader)
      .set('X-CSRF-Token', adminCookies[CSRF_COOKIE_NAME])
      .send({ isActive: false })
    expect(badId.status).toBe(400)

    // List users
    const listRes = await request(app)
      .get('/api/admin/users')
      .set('Cookie', adminCookieHeader)
    expect(listRes.status).toBe(200)
    expect(listRes.body.users.length).toBe(2)

    // Deactivate Eve
    const patchRes = await request(app)
      .patch(`/api/admin/users/${custId}`)
      .set('Cookie', adminCookieHeader)
      .set('X-CSRF-Token', adminCookies[CSRF_COOKIE_NAME])
      .send({ isActive: false })
    expect(patchRes.status).toBe(200)
    expect(patchRes.body.user.isActive).toBe(false)

    // Eve's existing valid JWT MUST now be rejected because DB status is checked!
    const eveMe = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`${AUTH_COOKIE_NAME}=${custCookies[AUTH_COOKIE_NAME]}`])
    expect(eveMe.status).toBe(403)
    expect(eveMe.body.code).toBe('ACCOUNT_DEACTIVATED')
  })

  it('validates monetary amounts as integer paise on Account model', async () => {
    const user = await User.create({
      name: 'Frank Tester',
      email: 'frank@example.test',
      passwordHash: await hashPassword('StrongPassword!1'),
      role: 'customer'
    })

    await expect(
      Account.create({
        userId: user._id,
        accountNumber: 'BSF99990001',
        accountType: 'savings',
        balanceInPaise: 123.45 // floating-point must fail!
      })
    ).rejects.toThrow()
  })
})
