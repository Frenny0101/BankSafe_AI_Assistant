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
/* BANKING API (Synthetic mock until Phase 3/banking routes)           */
/* ------------------------------------------------------------------ */

export const bankingApi = {
  getAccount: async () => {
    await delay(300)
    return clone(MOCK_ACCOUNT)
  },
  getTransactions: async () => {
    await delay(300)
    return clone(transactionsStore)
  },
  getMonthlyCashflow: async () => {
    await delay(200)
    return clone(MOCK_MONTHLY_CASHFLOW)
  },
  getCards: async () => {
    await delay(300)
    return clone(cardsStore)
  },
  transfer: async ({ toAccount, amount, note }) => {
    await delay(800)
    const parsedAmount = parseFloat(amount)
    if (!toAccount) throw new Error('Recipient account is required.')
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      throw new Error('Enter a valid transfer amount.')
    }
    if (parsedAmount > MOCK_ACCOUNT.availableBalance) {
      throw new Error('Amount exceeds your available balance.')
    }
    if (
      MOCK_ACCOUNT.dailyTransferUsed + parsedAmount >
      MOCK_ACCOUNT.dailyTransferLimit
    ) {
      throw new Error('This transfer would exceed your daily transfer limit.')
    }
    const reference = 'TRF-' + Math.floor(100000 + Math.random() * 900000)
    const maskedRecipient =
      toAccount.length > 4 ? '•••• ' + toAccount.slice(-4) : toAccount
    transactionsStore.unshift({
      id: 'txn-' + Date.now(),
      date: new Date().toISOString().slice(0, 10),
      merchant: 'Transfer to ' + maskedRecipient,
      category: 'Transfer',
      amount: -parsedAmount,
      type: 'debit',
      status: 'Completed',
      location: note ? 'Online — ' + note : 'Online'
    })
    return { success: true, reference }
  },
  blockCard: async (cardId) => {
    await delay(600)
    const card = cardsStore.find((c) => c.id === cardId)
    if (!card) throw new Error('Card not found.')
    card.status = 'Blocked'
    return { success: true, cardId, status: 'Blocked' }
  },
  setCardLimit: async (cardId, dailyLimit) => {
    await delay(600)
    const card = cardsStore.find((c) => c.id === cardId)
    if (!card) throw new Error('Card not found.')
    const parsed = parseInt(dailyLimit, 10)
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10000) {
      throw new Error('Limit must be between 0 and 10,000.')
    }
    card.dailyLimit = parsed
    return { success: true, cardId, dailyLimit: parsed }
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
  getPolicies: async () => {
    await delay(250)
    return clone(policiesStore)
  },
  uploadPolicy: async ({ title, version, category }) => {
    await delay(600)
    if (!title || !version || !category) {
      throw new Error('Title, version and category are required.')
    }
    const newPolicy = {
      id: 'pol-' + Date.now(),
      title,
      version,
      status: 'Pending Review',
      uploadedAt: new Date().toISOString().slice(0, 10),
      uploadedBy: 'Administrator (demo)',
      category,
      summary: 'Uploaded in the demo — pending automated screening and manual review.'
    }
    policiesStore.unshift(newPolicy)
    return clone(newPolicy)
  },
  reviewPolicy: async (policyId, decision) => {
    await delay(500)
    const policy = policiesStore.find((p) => p.id === policyId)
    if (!policy) throw new Error('Policy not found.')
    policy.status = decision === 'approve' ? 'Approved' : 'Pending Review'
    return clone(policy)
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
