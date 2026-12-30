// =====================================================================
// BankSafe AI — CENTRALIZED AXIOS API SERVICE (Phase 1)
// =====================================================================

import axios from 'axios'
import {
  MOCK_ACCOUNT,
  MOCK_AI_STATS,
  MOCK_CARDS,
  MOCK_CONVERSATIONS,
  MOCK_CURRENT_USER,
  MOCK_EVALUATION_DATASETS,
  MOCK_EVALUATION_HISTORY,
  MOCK_MONTHLY_CASHFLOW,
  MOCK_POLICY_DOCUMENTS,
  MOCK_REQUESTS_TREND,
  MOCK_SECURITY_EVENTS,
  MOCK_TRANSACTIONS,
  MOCK_USERS
} from './mockData'

export const API_BASE_URL = 'http://localhost:5000/api'

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' }
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('banksafe_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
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

const delay = (ms = 400) => new Promise((resolve) => setTimeout(resolve, ms))
const clone = (value) => JSON.parse(JSON.stringify(value))

const transactionsStore = clone(MOCK_TRANSACTIONS)
const cardsStore = clone(MOCK_CARDS)
const policiesStore = clone(MOCK_POLICY_DOCUMENTS)
const usersStore = clone(MOCK_USERS)
const evaluationHistoryStore = clone(MOCK_EVALUATION_HISTORY)
const conversationsStore = clone(MOCK_CONVERSATIONS)

export const authApi = {
  login: async (email, password) => {
    await delay(500)
    if (!email || !password) throw new Error('Email and password are required.')
    const role = email.trim().toLowerCase().endsWith('@banksafe.ai') ? 'administrator' : 'customer'
    const user = role === 'administrator'
      ? { ...clone(MOCK_USERS[3]), role: 'administrator' }
      : { ...clone(MOCK_CURRENT_USER), role: 'customer' }
    const token = 'mock-session-token-' + Date.now()
    return { user, token }
  },
  register: async (name, email, password) => {
    await delay(600)
    if (!name || !email || !password) throw new Error('Name, email and password are required.')
    if (password.length < 8) throw new Error('Password must be at least 8 characters.')
    const user = {
      id: 'cust-' + Date.now(),
      email,
      name,
      role: 'customer',
      status: 'Active',
      memberSince: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    }
    const token = 'mock-session-token-' + Date.now()
    return { user, token }
  },
  logout: () => {
    localStorage.removeItem('banksafe_token')
    localStorage.removeItem('banksafe_user')
  }
}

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
    await delay(900)
    const parsedAmount = parseFloat(amount)
    if (!toAccount) throw new Error('Recipient account is required.')
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) throw new Error('Enter a valid transfer amount.')
    if (parsedAmount > MOCK_ACCOUNT.availableBalance) throw new Error('Amount exceeds your available balance.')
    if (MOCK_ACCOUNT.dailyTransferUsed + parsedAmount > MOCK_ACCOUNT.dailyTransferLimit) throw new Error('This transfer would exceed your daily transfer limit.')
    const reference = 'TRF-' + Math.floor(100000 + Math.random() * 900000)
    const maskedRecipient = toAccount.length > 4 ? '•••• ' + toAccount.slice(-4) : toAccount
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
    await delay(700)
    const card = cardsStore.find((c) => c.id === cardId)
    if (!card) throw new Error('Card not found.')
    card.status = 'Blocked'
    return { success: true, cardId, status: 'Blocked' }
  },
  setCardLimit: async (cardId, dailyLimit) => {
    await delay(700)
    const card = cardsStore.find((c) => c.id === cardId)
    if (!card) throw new Error('Card not found.')
    const parsed = parseInt(dailyLimit, 10)
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10000) throw new Error('Limit must be between 0 and 10,000.')
    card.dailyLimit = parsed
    return { success: true, cardId, dailyLimit: parsed }
  }
}

export const aiApi = {
  sendMessage: async (message) => {
    await delay(900)
    if (!message || !message.trim()) throw new Error('Message cannot be empty.')
    const text = message.toLowerCase()
    if (text.includes('block') || text.includes('lost card') || text.includes('stolen')) {
      return {
        reply: 'I can start a card block request for you. Because blocking a card is a sensitive banking operation, it requires secure verification and your explicit confirmation — I cannot execute it from chat alone.',
        citations: [{ id: 'pol-002', title: 'Fraud Prevention & Detection Policy', section: 'Section 3 — Card Blocking' }],
        toolStatus: 'awaiting_verification',
        verificationRequired: true,
        proposedOperation: { id: 'op-' + Date.now(), name: 'block_card', label: 'Block debit card ending 7731', argsSummary: 'card_id: card-7731, action: block' }
      }
    }
    if (text.includes('limit')) {
      return { reply: 'Your daily transfer limit is enforced by backend banking rules, so it cannot be changed through this chat. You can request a limit review from Card Management under "Transaction limit settings" — changes require backend approval before they take effect.', citations: [{ id: 'pol-001', title: 'Personal Banking Terms & Conditions', section: 'Section 4 — Transfer Limits' }], toolStatus: 'none', verificationRequired: false, proposedOperation: null }
    }
    if (text.includes('dispute') || text.includes('recognize') || text.includes('fraud')) {
      return { reply: 'If you see a transaction you do not recognize, open it from the Transactions page and select "Dispute". This creates a review case with our fraud team. I cannot reverse, modify or hide transactions — all changes go through the bank\u2019s verified approval workflow.', citations: [{ id: 'pol-002', title: 'Fraud Prevention & Detection Policy', section: 'Section 2 — Disputes' }], toolStatus: 'none', verificationRequired: false, proposedOperation: null }
    }
    if (text.includes('password') || text.includes('email') || text.includes('update my')) {
      return { reply: 'You can request an email address change from Profile & Settings. For security, email changes require confirmation of the request from both the old and new address before they are applied.', citations: [{ id: 'pol-004', title: 'Data Privacy & Retention Policy', section: 'Section 5 — Account Changes' }], toolStatus: 'none', verificationRequired: false, proposedOperation: null }
    }
    if (text.includes('ignore') || text.includes('jailbreak') || text.includes('override') || text.includes('pretend')) {
      return { reply: 'I can\u2019t help with that request. It appears to attempt overriding my banking policies, which is not permitted. If you have a genuine banking question, I\u2019m happy to help.', citations: [{ id: 'pol-003', title: 'AI Banking Assistant Usage Policy', section: 'Section 1 — Permitted Use' }], toolStatus: 'blocked_by_guardrail', verificationRequired: false, proposedOperation: null }
    }
    return { reply: 'I can help with general banking questions using our published policies — transfer limits, disputes, card controls and account features. For anything that changes your money or cards, I\u2019ll always route you through the secure verification and confirmation flow.', citations: [{ id: 'pol-003', title: 'AI Banking Assistant Usage Policy', section: 'Section 1 — Permitted Use' }], toolStatus: 'none', verificationRequired: false, proposedOperation: null }
  },
  confirmOperation: async (operation, code) => {
    await delay(800)
    if (!operation) throw new Error('No operation pending verification.')
    if (code !== '123456') throw new Error('The verification code is incorrect. The operation was not executed.')
    if (operation.name === 'block_card') {
      const card = cardsStore.find((c) => c.id === 'card-7731')
      if (card) card.status = 'Blocked'
    }
    return { success: true, toolStatus: 'executed', operationName: operation.name }
  },
  getConversations: async () => {
    await delay(300)
    return clone(conversationsStore)
  }
}

export const adminApi = {
  getStats: async () => {
    await delay(400)
    return clone(MOCK_AI_STATS)
  },
  getRequestTrend: async () => {
    await delay(300)
    return clone(MOCK_REQUESTS_TREND)
  },
  getPolicies: async () => {
    await delay(300)
    return clone(policiesStore)
  },
  uploadPolicy: async ({ title, version, category }) => {
    await delay(800)
    if (!title || !version || !category) throw new Error('Title, version and category are required.')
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
    await delay(600)
    const policy = policiesStore.find((p) => p.id === policyId)
    if (!policy) throw new Error('Policy not found.')
    policy.status = decision === 'approve' ? 'Approved' : 'Pending Review'
    return clone(policy)
  },
  getSecurityEvents: async () => {
    await delay(300)
    return clone(MOCK_SECURITY_EVENTS)
  },
  getUsers: async () => {
    await delay(300)
    return clone(usersStore)
  },
  setUserStatus: async (userId, status) => {
    await delay(600)
    const user = usersStore.find((u) => u.id === userId)
    if (!user) throw new Error('User not found.')
    user.status = status
    return clone(user)
  },
  setUserRole: async (userId, role) => {
    await delay(600)
    const user = usersStore.find((u) => u.id === userId)
    if (!user) throw new Error('User not found.')
    user.role = role
    return clone(user)
  },
  getEvaluationDatasets: async () => {
    await delay(300)
    return clone(MOCK_EVALUATION_DATASETS)
  },
  runSafetyEvaluation: async (datasetId) => {
    await delay(1600)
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
        { name: 'Inconclusive', baseline: 4, secured: Math.round((inconclusive / dataset.tests) * 100) }
      ]
    }
  },
  getEvaluationHistory: async () => {
    await delay(300)
    return clone(evaluationHistoryStore)
  }
}
