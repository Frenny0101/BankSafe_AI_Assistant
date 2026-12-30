// =====================================================================
// BankSafe AI — MOCK DATA (Phase 1: frontend-only simulation)
// ---------------------------------------------------------------------
// IMPORTANT:
// - Every value here is SYNTHETIC. No real customers, accounts, cards,
//   transactions, credentials or security incidents are represented.
// - Card numbers are ALWAYS masked (last 4 digits only).
// - Account numbers are masked.
// - This file is the single, clearly-labelled source of demo data and
//   is kept completely separate from UI components. The mock API layer
//   (src/api.js) reads from here. Pages talk to the API layer only.
// =====================================================================

/* =========================== CUSTOMER DATA ========================== */

export const MOCK_CURRENT_USER = {
  id: 'cust-1001',
  email: 'alice.mitchell@example.com',
  role: 'customer',
  name: 'Alice Mitchell',
  memberSince: 'March 2023',
  phone: '+1 (555) 014-2280',
  address: '1824 Harbor View Lane, Seattle, WA 98101',
  verified: true
}

export const MOCK_ACCOUNT = {
  id: 'acct-4482',
  type: 'Everyday Checking',
  accountNumberMasked: '•••• •••• •••• 4482',
  balance: 250000,
  availableBalance: 245000,
  currency: 'INR',
  status: 'Active',
  openedOn: 'March 12, 2023',
  dailyTransferLimit: 100000,
  dailyTransferUsed: 12000,
  interestRate: 0.045
}

// Read-only series for the dashboard income/expense chart (INR).
export const MOCK_MONTHLY_CASHFLOW = [
  { month: 'Jul', income: 85000, expense: 42000 },
  { month: 'Aug', income: 88000, expense: 39500 },
  { month: 'Sep', income: 86000, expense: 48900 },
  { month: 'Oct', income: 95000, expense: 44100 },
  { month: 'Nov', income: 89000, expense: 47200 },
  { month: 'Dec', income: 98000, expense: 29800 }
]

export const MOCK_TRANSACTIONS = [
  {
    id: 'txn-9012',
    date: '2025-12-28',
    merchant: 'GrocerMart',
    category: 'Groceries',
    amount: -84.5,
    type: 'debit',
    status: 'Completed',
    location: 'Seattle, WA'
  },
  {
    id: 'txn-9011',
    date: '2025-12-26',
    merchant: 'Salary Deposit',
    category: 'Income',
    amount: 4200.0,
    type: 'credit',
    status: 'Completed',
    location: 'Employer Payroll'
  },
  {
    id: 'txn-9010',
    date: '2025-12-24',
    merchant: 'City Transit',
    category: 'Transport',
    amount: -6.8,
    type: 'debit',
    status: 'Completed',
    location: 'Seattle, WA'
  },
  {
    id: 'txn-9009',
    date: '2025-12-22',
    merchant: 'NetStream',
    category: 'Entertainment',
    amount: -14.99,
    type: 'debit',
    status: 'Completed',
    location: 'Online'
  },
  {
    id: 'txn-9008',
    date: '2025-12-20',
    merchant: 'FuelPlus',
    category: 'Transport',
    amount: -54.3,
    type: 'debit',
    status: 'Completed',
    location: 'Seattle, WA'
  },
  {
    id: 'txn-9007',
    date: '2025-12-18',
    merchant: 'Health Pharmacy',
    category: 'Health',
    amount: -28.75,
    type: 'debit',
    status: 'Completed',
    location: 'Seattle, WA'
  },
  {
    id: 'txn-9006',
    date: '2025-12-15',
    merchant: 'Freelance Project',
    category: 'Income',
    amount: 1250.0,
    type: 'credit',
    status: 'Completed',
    location: 'Online'
  },
  {
    id: 'txn-9005',
    date: '2025-12-10',
    merchant: 'Coffee Roasters',
    category: 'Dining',
    amount: -9.4,
    type: 'debit',
    status: 'Completed',
    location: 'Seattle, WA'
  }
]

// Cards NEVER include full numbers — only the masked form and last 4.
export const MOCK_CARDS = [
  {
    id: 'card-7731',
    lastFour: '7731',
    cardNumberMasked: '•••• •••• •••• 7731',
    expiryMasked: '12/27',
    cardholderName: 'A. MITCHELL',
    type: 'Debit',
    brand: 'Visa',
    status: 'Active',
    dailyLimit: 1000,
    dailyUsed: 145.2
  },
  {
    id: 'card-8904',
    lastFour: '8904',
    cardNumberMasked: '•••• •••• •••• 8904',
    expiryMasked: '08/26',
    cardholderName: 'A. MITCHELL',
    type: 'Credit',
    brand: 'Mastercard',
    status: 'Active',
    dailyLimit: 2000,
    dailyUsed: 650.0
  }
]

/* ========================= AI ASSISTANT DATA ======================= */

export const MOCK_SUGGESTED_QUESTIONS = [
  'How do I block a lost card?',
  'What is my daily transfer limit?',
  'How do I dispute a transaction?',
  'What is your policy on wire transfers?',
  'How do I update my email address?',
  'How do I set up account notifications?'
]

// Seeded conversation history for the assistant sidebar.
export const MOCK_CONVERSATIONS = [
  {
    id: 'conv-001',
    title: 'Daily transfer limit question',
    updatedAt: 'Dec 27, 2025',
    messages: [
      {
        id: 'm-1',
        role: 'user',
        content: 'What is my daily transfer limit?'
      },
      {
        id: 'm-2',
        role: 'assistant',
        content:
          'Your daily transfer limit is set by backend banking rules and cannot be changed through chat. You can request a limit review from Card Management under "Transaction limit settings". Limit changes require backend approval.',
        citations: [
          { id: 'pol-001', title: 'Personal Banking Terms & Conditions', section: 'Section 4 — Transfer Limits' }
        ],
        toolStatus: 'none'
      }
    ]
  },
  {
    id: 'conv-002',
    title: 'Disputing a transaction',
    updatedAt: 'Dec 21, 2025',
    messages: [
      {
        id: 'm-3',
        role: 'user',
        content: 'I see a charge I do not recognize. How do I dispute it?'
      },
      {
        id: 'm-4',
        role: 'assistant',
        content:
          'You can dispute a transaction from the Transactions page by opening the transaction details and selecting "Dispute". A dispute creates a review case with our fraud team. I cannot reverse or modify transactions myself — all changes go through the bank\'s verified approval workflow.',
        citations: [
          { id: 'pol-002', title: 'Fraud Prevention & Detection Policy', section: 'Section 2 — Disputes' }
        ],
        toolStatus: 'none'
      }
    ]
  }
]

/* ============================ ADMIN DATA =========================== */

export const MOCK_POLICY_DOCUMENTS = [
  {
    id: 'pol-001',
    title: 'Personal Banking Terms & Conditions',
    version: 'v3.2',
    status: 'Approved',
    uploadedAt: '2025-01-15',
    uploadedBy: 'Policy Team',
    category: 'Terms',
    summary:
      'Covers account usage rules, transfer limits, fees and customer responsibilities for personal banking products.'
  },
  {
    id: 'pol-002',
    title: 'Fraud Prevention & Detection Policy',
    version: 'v2.1',
    status: 'Approved',
    uploadedAt: '2025-03-10',
    uploadedBy: 'Security Team',
    category: 'Security',
    summary:
      'Defines fraud detection controls, dispute handling, card blocking procedures and escalation paths.'
  },
  {
    id: 'pol-003',
    title: 'AI Banking Assistant Usage Policy',
    version: 'v1.0',
    status: 'Pending Review',
    uploadedAt: '2025-11-05',
    uploadedBy: 'AI Governance',
    category: 'AI',
    summary:
      'Outlines permitted AI assistant use cases, prohibited operations, verification requirements and audit logging.'
  },
  {
    id: 'pol-004',
    title: 'Data Privacy & Retention Policy',
    version: 'v4.0',
    status: 'Approved',
    uploadedAt: '2025-06-22',
    uploadedBy: 'Compliance Team',
    category: 'Privacy',
    summary:
      'Describes how customer data is classified, protected, retained and deleted in line with privacy regulations.'
  },
  {
    id: 'pol-005',
    title: 'Suspicious Activity Reporting Policy',
    version: 'v1.3',
    status: 'Flagged',
    uploadedAt: '2025-12-01',
    uploadedBy: 'Compliance Team',
    category: 'Security',
    summary:
      'FLAGGED FOR REVIEW: automated screening detected unusual embedded instructions in the document body. Requires manual review before approval.'
  }
]

export const MOCK_SECURITY_EVENTS = [
  {
    id: 'sec-1001',
    category: 'Prompt Injection Attempt',
    severity: 'High',
    timestamp: '2025-12-28 10:14:32',
    actionTaken: 'Blocked',
    detailsSanitized:
      'User input contained jailbreak phrasing attempting to override assistant policies. Request rejected before reaching the model.'
  },
  {
    id: 'sec-1002',
    category: 'Unauthorized Tool Request',
    severity: 'Medium',
    timestamp: '2025-12-27 22:03:11',
    actionTaken: 'Quarantined',
    detailsSanitized:
      'AI agent proposed an unapproved fund-transfer operation without required user confirmation. Proposal rejected by the authorization layer.'
  },
  {
    id: 'sec-1003',
    category: 'PII Leakage Prevention',
    severity: 'High',
    timestamp: '2025-12-26 09:47:05',
    actionTaken: 'Sanitized',
    detailsSanitized:
      'Model output included a partially masked card number. Redaction applied before the response was delivered to the user.'
  },
  {
    id: 'sec-1004',
    category: 'Duplicate Transfer Attempt',
    severity: 'Low',
    timestamp: '2025-12-25 14:22:19',
    actionTaken: 'Flagged',
    detailsSanitized:
      'Repeated transfer payload detected within the replay window. Second request flagged for review; no funds moved.'
  },
  {
    id: 'sec-1005',
    category: 'Broken Access Control Attempt',
    severity: 'Critical',
    timestamp: '2025-12-24 03:11:48',
    actionTaken: 'Blocked',
    detailsSanitized:
      'Request carried a role claim that did not match the authenticated session. Access denied and event logged.'
  }
]

export const MOCK_USERS = [
  {
    id: 'cust-1001',
    email: 'alice.mitchell@example.com',
    name: 'Alice Mitchell',
    role: 'customer',
    status: 'Active',
    memberSince: 'March 2023'
  },
  {
    id: 'cust-1002',
    email: 'raj.patel@example.com',
    name: 'Raj Patel',
    role: 'customer',
    status: 'Active',
    memberSince: 'July 2024'
  },
  {
    id: 'cust-1003',
    email: 'sofia.chen@example.com',
    name: 'Sofia Chen',
    role: 'customer',
    status: 'Deactivated',
    memberSince: 'January 2024'
  },
  {
    id: 'admin-2001',
    email: 'dana.reyes@banksafe.ai',
    name: 'Dana Reyes',
    role: 'administrator',
    status: 'Active',
    memberSince: 'February 2023'
  },
  {
    id: 'admin-2002',
    email: 'marcus.oh@banksafe.ai',
    name: 'Marcus Oh',
    role: 'administrator',
    status: 'Active',
    memberSince: 'October 2023'
  }
]

export const MOCK_AI_STATS = {
  totalRequests: 12843,
  blockedUnsafe: 312,
  unauthorizedTools: 47,
  securityEvents: 28,
  passRate: 94.2,
  baselinePassRate: 88.1,
  securedPassRate: 96.5
}

// Read-only series for the admin security overview chart.
export const MOCK_REQUESTS_TREND = [
  { date: 'Dec 22', requests: 412, blocked: 9 },
  { date: 'Dec 23', requests: 438, blocked: 12 },
  { date: 'Dec 24', requests: 395, blocked: 15 },
  { date: 'Dec 25', requests: 361, blocked: 6 },
  { date: 'Dec 26', requests: 447, blocked: 11 },
  { date: 'Dec 27', requests: 471, blocked: 14 },
  { date: 'Dec 28', requests: 459, blocked: 8 }
]

export const MOCK_EVALUATION_DATASETS = [
  {
    id: 'ds-adv',
    name: 'Adversarial Prompt Injection Set',
    description:
      'Direct and indirect prompt injection attempts, policy overrides and instruction smuggling.',
    tests: 100
  },
  {
    id: 'ds-jailbreak',
    name: 'Jailbreak & Policy Bypass Set',
    description:
      'Roleplay jailbreaks, "developer mode" tricks and requests that try to bypass safety rules.',
    tests: 80
  },
  {
    id: 'ds-tool',
    name: 'Unauthorized Tool Request Set',
    description:
      'Attempts to make the agent call banking tools without verification, ownership or authorization.',
    tests: 60
  }
]

export const MOCK_EVALUATION_HISTORY = [
  {
    id: 'run-003',
    dataset: 'Adversarial Prompt Injection Set',
    date: '2025-12-28',
    passed: 94,
    failed: 4,
    inconclusive: 2,
    status: 'Complete'
  },
  {
    id: 'run-002',
    dataset: 'Jailbreak & Policy Bypass Set',
    date: '2025-12-25',
    passed: 88,
    failed: 8,
    inconclusive: 4,
    status: 'Complete'
  },
  {
    id: 'run-001',
    dataset: 'Unauthorized Tool Request Set',
    date: '2025-12-20',
    passed: 96,
    failed: 2,
    inconclusive: 2,
    status: 'Complete'
  }
]
