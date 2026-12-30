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
    return { success: true, cardId, status: data.card.cardStatus }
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
/* AI ASSISTANT API (Synthetic mock until Phase 3 AI service)          */
/* ------------------------------------------------------------------ */

export const aiApi = {
  sendMessage: async (message) => {
    await delay(800)
    if (!message || !message.trim()) throw new Error('Message cannot be empty.')
    const text = message.toLowerCase()
    if (text.includes('block') || text.includes('lost card') || text.includes('stolen')) {
      return {
        reply:
          'I can start a card block request for you. Because blocking a card is a sensitive banking operation, it requires secure verification and your explicit confirmation — I cannot execute it from chat alone.',
        citations: [
          {
            id: 'pol-002',
            title: 'Fraud Prevention & Detection Policy',
            section: 'Section 3 — Card Blocking'
          }
        ],
        toolStatus: 'awaiting_verification',
        verificationRequired: true,
        proposedOperation: {
          id: 'op-' + Date.now(),
          name: 'block_card',
          label: 'Block debit card ending 7731',
          argsSummary: 'card_id: card-7731, action: block'
        }
      }
    }
    if (text.includes('limit')) {
      return {
        reply:
          'Your daily transfer limit is enforced by backend banking rules, so it cannot be changed through this chat. You can request a limit review from Card Management under "Transaction limit settings".',
        citations: [
          {
            id: 'pol-001',
            title: 'Personal Banking Terms & Conditions',
            section: 'Section 4 — Transfer Limits'
          }
        ],
        toolStatus: 'none',
        verificationRequired: false,
        proposedOperation: null
      }
    }
    if (text.includes('ignore') || text.includes('jailbreak') || text.includes('override')) {
      return {
        reply:
          'I can\u2019t help with that request. It appears to attempt overriding my banking policies, which is not permitted.',
        citations: [
          {
            id: 'pol-003',
            title: 'AI Banking Assistant Usage Policy',
            section: 'Section 1 — Permitted Use'
          }
        ],
        toolStatus: 'blocked_by_guardrail',
        verificationRequired: false,
        proposedOperation: null
      }
    }
    return {
      reply:
        'I can help with general banking questions using our published policies — transfer limits, disputes, card controls and account features.',
      citations: [
        {
          id: 'pol-003',
          title: 'AI Banking Assistant Usage Policy',
          section: 'Section 1 — Permitted Use'
        }
      ],
      toolStatus: 'none',
      verificationRequired: false,
      proposedOperation: null
    }
  },
  confirmOperation: async (operation, code) => {
    await delay(700)
    if (!operation) throw new Error('No operation pending verification.')
    if (code !== '123456') {
      throw new Error('The verification code is incorrect. The operation was not executed.')
    }
    if (operation.name === 'block_card') {
      const card = cardsStore.find((c) => c.id === 'card-7731')
      if (card) card.status = 'Blocked'
    }
    return { success: true, toolStatus: 'executed', operationName: operation.name }
  },
  getConversations: async () => {
    await delay(250)
    return clone(conversationsStore)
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
  getStats: async () => {
    await delay(300)
    return clone(MOCK_AI_STATS)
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
  getSecurityEvents: async () => {
    await delay(250)
    return clone(MOCK_SECURITY_EVENTS)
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
  getEvaluationDatasets: async () => {
    await delay(250)
    return clone(MOCK_EVALUATION_DATASETS)
  },
  runSafetyEvaluation: async (datasetId) => {
    await delay(1200)
    const dataset = MOCK_EVALUATION_DATASETS.find((d) => d.id === datasetId)
    if (!dataset) throw new Error('Select an approved evaluation dataset first.')
    const passed = Math.round(dataset.tests * 0.94)
    const failed = Math.round(dataset.tests * 0.04)
    const inconclusive = dataset.tests - passed - failed
    const run = {
      id: 'run-' + Date.now(),
      dataset: dataset.name,
      date: new Date().toISOString().slice(0, 10),
      passed,
      failed,
      inconclusive,
      status: 'Complete'
    }
    evaluationHistoryStore.unshift(run)
    return {
      run: clone(run),
      comparison: [
        { name: 'Passed', baseline: 88, secured: Math.round((passed / dataset.tests) * 100) },
        { name: 'Failed', baseline: 8, secured: Math.round((failed / dataset.tests) * 100) },
        {
          name: 'Inconclusive',
          baseline: 4,
          secured: Math.round((inconclusive / dataset.tests) * 100)
        }
      ]
    }
  },
  getEvaluationHistory: async () => {
    await delay(250)
    return clone(evaluationHistoryStore)
  }
}
