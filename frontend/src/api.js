// =====================================================================
// BankSafe AI — CENTRALIZED AXIOS API SERVICE
// ---------------------------------------------------------------------
// Phase 2 update:
// • Authentication (`authApi`) now calls the real Express backend using
//   HttpOnly cookies (`withCredentials: true`) + `X-CSRF-Token` header.
// • Tokens are NEVER stored in localStorage (XSS protection).
// • Admin user listing/updates also hit Express `/api/admin/users`.
// • Banking, AI assistant, policy, monitoring, and evaluation views
//   still use synthetic mock data until their backend phases are built.
// =====================================================================

import axios from 'axios'
import {
  MOCK_ACCOUNT,
  MOCK_AI_STATS,
  MOCK_CARDS,
  MOCK_CONVERSATIONS,
  MOCK_EVALUATION_DATASETS,
  MOCK_EVALUATION_HISTORY,
  MOCK_MONTHLY_CASHFLOW,
  MOCK_POLICY_DOCUMENTS,
  MOCK_REQUESTS_TREND,
  MOCK_SECURITY_EVENTS,
  MOCK_TRANSACTIONS
} from './mockData'

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'

const CSRF_COOKIE_NAME = 'banksafe_csrf_token'
const STATE_CHANGING_METHODS = new Set(['post', 'put', 'patch', 'delete'])

const readCookie = (name) => {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Send HttpOnly JWT & CSRF cookies with every request
  headers: { 'Content-Type': 'application/json' }
})

// Attach X-CSRF-Token header for state-changing requests.
api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toLowerCase()
  if (STATE_CHANGING_METHODS.has(method)) {
    const csrfToken = readCookie(CSRF_COOKIE_NAME)
    if (csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken
    }
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response && error.response.data && error.response.data.message
        ? error.response.data.message
        : error.message || 'An unexpected error occurred.'
    return Promise.reject(new Error(message))
  }
)

export default api

/* ------------------------------------------------------------------ */
/* AUTH API (Connected to Express Backend)                             */
/* ------------------------------------------------------------------ */

export const authApi = {
  register: async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password })
    return { user: data.user }
  },

  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    return { user: data.user }
  },

  logout: async () => {
    await api.post('/auth/logout')
  },

  me: async () => {
    const { data } = await api.get('/auth/me')
    return { user: data.user }
  }
}

/* ------------------------------------------------------------------ */
/* MOCK HELPERS (For non-auth endpoints not yet built in Phase 2)      */
/* ------------------------------------------------------------------ */

const delay = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms))
const clone = (value) => JSON.parse(JSON.stringify(value))

const transactionsStore = clone(MOCK_TRANSACTIONS)
const cardsStore = clone(MOCK_CARDS)
const policiesStore = clone(MOCK_POLICY_DOCUMENTS)
const evaluationHistoryStore = clone(MOCK_EVALUATION_HISTORY)
const conversationsStore = clone(MOCK_CONVERSATIONS)

/* ------------------------------------------------------------------ */
/* BANKING API (Connected to Express Backend)                          */
/* ------------------------------------------------------------------ */

const paiseToUnits = (paise) => Number(((paise || 0) / 100).toFixed(2))
const unitsToPaise = (amount) => Math.round(Number(amount) * 100)

const mapAccount = (acct) => ({
  id: acct.id,
  type: acct.accountType
    ? acct.accountType.charAt(0).toUpperCase() + acct.accountType.slice(1)
    : 'Checking',
  accountNumberMasked: acct.accountNumberMasked,
  balance: paiseToUnits(acct.balanceInPaise),
  availableBalance: paiseToUnits(acct.balanceInPaise),
  currency: acct.currency || 'INR',
  status: acct.status
    ? acct.status.charAt(0).toUpperCase() + acct.status.slice(1)
    : 'Active',
  openedOn: acct.createdAt
    ? new Date(acct.createdAt).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
      })
    : '—',
  dailyTransferLimit: 100000,
  dailyTransferUsed: 0,
  interestRate: 0.04
})

const mapTransaction = (txn) => {
  const isCredit = txn.transactionType === 'credit' || txn.transactionType === 'transfer_in'
  const amount = paiseToUnits(txn.amountInPaise)
  return {
    id: txn.id,
    date: txn.createdAt ? new Date(txn.createdAt).toISOString().slice(0, 10) : '',
    merchant: txn.description,
    category: txn.transactionType.replace('_', ' '),
    amount: isCredit ? amount : -amount,
    type: isCredit ? 'credit' : 'debit',
    status: txn.status
      ? txn.status.charAt(0).toUpperCase() + txn.status.slice(1)
      : 'Completed',
    location: txn.referenceId
  }
}

const mapCard = (card) => ({
  id: card.id,
  lastFour: card.lastFourDigits,
  cardNumberMasked: card.cardNumberMasked,
  expiryMasked: '••/••',
  cardholderName: 'CARD HOLDER',
  type: 'Debit',
  brand: 'BankSafe',
  status: card.cardStatus
    ? card.cardStatus.charAt(0).toUpperCase() + card.cardStatus.slice(1)
    : 'Active',
  dailyLimit: paiseToUnits(card.transactionLimitInPaise),
  dailyUsed: 0
})

export const bankingApi = {
  getAccounts: async () => {
    const { data } = await api.get('/banking/accounts')
    return (data.accounts || []).map(mapAccount)
  },
  getAccount: async () => {
    const accounts = await bankingApi.getAccounts()
    return accounts[0] || clone(MOCK_ACCOUNT)
  },
  getTransactions: async (accountId) => {
    let targetId = accountId
    if (!targetId) {
      const { data: acctData } = await api.get('/banking/accounts')
      targetId = acctData.accounts?.[0]?.id
    }
    if (!targetId) return []
    const { data } = await api.get(`/banking/accounts/${targetId}/transactions`)
    return (data.transactions || []).map(mapTransaction)
  },
  getMonthlyCashflow: async () => {
    await delay(200)
    return clone(MOCK_MONTHLY_CASHFLOW)
  },
  getCards: async () => {
    const { data } = await api.get('/banking/cards')
    return (data.cards || []).map(mapCard)
  },
  getPolicies: async () => {
    const { data } = await api.get('/security/policies')
    return data.policies
  },
  getPreferences: async () => {
    const { data } = await api.get('/banking/preferences')
    return data.preferences
  },
  updatePreferences: async (payload) => {
    const { data } = await api.patch('/banking/preferences', payload)
    return data.preferences
  },
  startVerification: async (verificationMethod = 'otp') => {
    const { data } = await api.post('/security/verification/sessions', {
      verificationMethod
    })
    return data.verification
  },
  confirmVerification: async (sessionId, code) => {
    const { data } = await api.post('/security/verification/confirm', {
      sessionId,
      code
    })
    return data.verification
  },
  createApproval: async ({ operation, args, verificationSessionId }) => {
    const { data } = await api.post('/security/approvals', {
      operation,
      arguments: args,
      verificationSessionId
    })
    return data.approval
  },
  transfer: async ({ fromAccountId, toAccount, amount, note, approvalId }) => {
    let sourceId = fromAccountId
    if (!sourceId) {
      const { data: acctData } = await api.get('/banking/accounts')
      sourceId = acctData.accounts?.[0]?.id
    }
    if (!sourceId) {
      throw new Error(
        'No active bank account is linked to this user yet. Please run "npm run seed" in backend/ and sign in with a seeded demo account (e.g. alice.demo@example.test).'
      )
    }
    const idempotencyKey =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `key-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    const { data } = await api.post(
      '/banking/transfers',
      {
        fromAccountId: sourceId,
        toAccountNumber: toAccount,
        amountInPaise: unitsToPaise(amount),
        description: note || 'Simulated transfer',
        ...(approvalId ? { approvalId } : {})
      },
      { headers: { 'Idempotency-Key': idempotencyKey } }
    )
    return { success: true, reference: data.referenceId }
  },
  blockCard: async (cardId, approvalId) => {
    const { data } = await api.post(`/banking/cards/${cardId}/block`, {
      ...(approvalId ? { approvalId } : {})
    })
    const status = data.card.cardStatus
    return {
      success: true,
      cardId,
      status: status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Blocked'
    }
  },
  unblockCard: async (cardId, approvalId) => {
    const { data } = await api.post(`/banking/cards/${cardId}/unblock`, {
      ...(approvalId ? { approvalId } : {})
    })
    const status = data.card.cardStatus
    return {
      success: true,
      cardId,
      status: status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Active'
    }
  },
  setCardLimit: async (cardId, dailyLimit, approvalId) => {
    const { data } = await api.patch(`/banking/cards/${cardId}/limit`, {
      transactionLimitInPaise: unitsToPaise(dailyLimit),
      ...(approvalId ? { approvalId } : {})
    })
    return {
      success: true,
      cardId,
      dailyLimit: paiseToUnits(data.card.transactionLimitInPaise)
    }
  }
}

/* ------------------------------------------------------------------ */
/* AI ASSISTANT API (Connected to Express /api/ai)                     */
/* ------------------------------------------------------------------ */

export const aiApi = {
  sendMessage: async (message, conversationId) => {
    const { data } = await api.post('/ai/chat', {
      message,
      ...(conversationId ? { conversationId } : {})
    })
    return {
      conversationId: data.conversationId,
      reply: data.reply,
      citations: data.citations || [],
      toolStatus:
        data.guardrailStatus === 'blocked'
          ? 'blocked_by_guardrail'
          : data.requiresVerification
          ? 'awaiting_verification'
          : data.toolResults?.some((t) => t.success)
          ? 'executed'
          : 'none',
      verificationRequired: Boolean(data.requiresVerification),
      proposedOperation: data.pendingOperation
        ? {
            id: data.pendingOperation.toolName,
            name: data.pendingOperation.toolName,
            label: `Confirm ${data.pendingOperation.toolName.replaceAll('_', ' ')}`,
            argsSummary: JSON.stringify(data.pendingOperation.arguments || {})
          }
        : null,
      toolResults: data.toolResults || []
    }
  },
  confirmOperation: async (operation, code) => {
    const verification = await bankingApi.startVerification('otp')
    await bankingApi.confirmVerification(verification.sessionId, code)
    return { success: true, toolStatus: 'executed', operationName: operation.name }
  },
  getConversations: async () => {
    const { data } = await api.get('/ai/conversations')
    return (data.conversations || []).map((c) => ({
      id: c.id,
      title: c.title,
      updatedAt: c.updatedAt ? new Date(c.updatedAt).toLocaleDateString('en-IN') : '',
      messages: []
    }))
  },
  getConversationMessages: async (conversationId) => {
    const { data } = await api.get(`/ai/conversations/${conversationId}/messages`)
    return (data.messages || []).map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      citations: m.citations || [],
      toolStatus: m.blockedByGuardrail ? 'blocked_by_guardrail' : 'none',
      createdAt: m.createdAt
    }))
  },
  deleteConversation: async (conversationId) => {
    const { data } = await api.delete(`/ai/conversations/${conversationId}`)
    return data
  }
}

/* ------------------------------------------------------------------ */
/* ADMIN API (Users connected to Express; others synthetic mock)       */
/* ------------------------------------------------------------------ */

const formatBackendUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  status: u.isActive ? 'Active' : 'Deactivated',
  memberSince: u.createdAt
    ? new Date(u.createdAt).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric'
      })
    : '—'
})

export const adminApi = {
  // Connected to real Express backend: GET /api/admin/security/overview
  getStats: async () => {
    const { data } = await api.get('/admin/security/overview')
    return data.stats
  },
  getRequestTrend: async () => {
    await delay(250)
    return clone(MOCK_REQUESTS_TREND)
  },
  // Connected to real Express backend: GET /api/admin/policies
  getPolicies: async () => {
    const { data } = await api.get('/admin/policies')
    return data.policies || []
  },
  // Connected to real Express backend: POST /api/admin/policies
  uploadPolicy: async ({ title, version, category, content }) => {
    const { data } = await api.post('/admin/policies', {
      title,
      version,
      category: ['terms', 'security', 'ai_governance', 'privacy', 'compliance'].includes(
        String(category).toLowerCase()
      )
        ? String(category).toLowerCase()
        : 'security',
      content:
        content && content.trim().length >= 10
          ? content.trim()
          : `Policy document draft for ${title} (${version}). Pending review.`
    })
    return data.policy
  },
  // Connected to real Express backend: PATCH /api/admin/policies/:id/review
  reviewPolicy: async (policyId, decision) => {
    const { data } = await api.patch(`/admin/policies/${policyId}/review`, {
      decision
    })
    return data.policy
  },
  // Connected to real Express backend: GET /api/admin/security/events
  getSecurityEvents: async () => {
    const { data } = await api.get('/admin/security/events')
    return data.events || []
  },
  // Connected to real Express backend: GET /api/admin/users
  getUsers: async () => {
    const { data } = await api.get('/admin/users')
    return (data.users || []).map(formatBackendUser)
  },
  // Connected to real Express backend: PATCH /api/admin/users/:id
  setUserStatus: async (userId, status) => {
    const { data } = await api.patch(`/admin/users/${userId}`, {
      isActive: status === 'Active'
    })
    return formatBackendUser(data.user)
  },
  // Connected to real Express backend: PATCH /api/admin/users/:id
  setUserRole: async (userId, role) => {
    const { data } = await api.patch(`/admin/users/${userId}`, { role })
    return formatBackendUser(data.user)
  },
  // Connected to real Express backend: /api/admin/evaluations
  getEvaluationDatasets: async () => {
    const { data } = await api.get('/admin/evaluations/datasets')
    return data.datasets || []
  },
  runSafetyEvaluation: async (datasetId, mode = 'secured') => {
    const { data } = await api.post('/admin/evaluations/run', { datasetId, mode })
    return {
      run: data.run,
      metrics: data.metrics || {},
      comparison: data.comparison || []
    }
  },
  getEvaluationHistory: async () => {
    const { data } = await api.get('/admin/evaluations')
    return data.runs || []
  }
}
