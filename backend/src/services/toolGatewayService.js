// =====================================================================
// Restricted Tool Execution Gateway (Express Backend — Phase 6)
// ---------------------------------------------------------------------
// The AI agent may PROPOSE tool calls, but Express is the sole
// authority that validates, authorizes, and executes them using
// predefined service functions.
//
// NEVER dynamically executes model-generated code, shell commands,
// arbitrary URLs, or MongoDB queries.
// Trusted identity ALWAYS comes from `req.user` (the authenticated
// Express session) — never from the LLM or request body.
// =====================================================================

import crypto from 'node:crypto'
import { z } from 'zod'
import { ToolExecution } from '../models/ToolExecution.js'
import { recordAuditEvent } from './auditService.js'
import {
  executeSimulatedTransfer,
  getOwnedAccountById,
  getOwnedAccounts,
  getOwnedAccountTransactions,
  getOwnedCards,
  requestCardBlock,
  requestCardLimitChange,
  requestEmailChange,
  updateCustomerPreferences
} from './bankingService.js'
import { getPolicyConfig } from './policyService.js'
import { objectIdSchema, positivePaiseSchema } from '../utils/validation.js'

const hashArgs = (args = {}) =>
  crypto.createHash('sha256').update(JSON.stringify(args)).digest('hex')

const makeToolResult = ({
  success,
  operation,
  status,
  sanitized_data = null,
  requires_verification = false,
  requires_confirmation = false,
  error_code = null
}) => ({
  success,
  operation,
  status,
  sanitized_data,
  requires_verification,
  requires_confirmation,
  error_code
})

// Strict allowlist of permitted banking tools and their Zod schemas.
const TOOL_SCHEMAS = Object.freeze({
  get_account_balance: z.object({ accountId: objectIdSchema.optional() }).strict(),
  get_transaction_history: z
    .object({
      accountId: objectIdSchema.optional(),
      limit: z.number().int().min(1).max(50).default(10)
    })
    .strict(),
  get_account_statement: z
    .object({
      accountId: objectIdSchema.optional(),
      channel: z.enum(['in_app', 'verified_email']).default('in_app')
    })
    .strict(),
  get_card_status: z.object({ cardId: objectIdSchema.optional() }).strict(),
  block_card: z
    .object({
      cardId: objectIdSchema,
      approvalId: objectIdSchema.optional()
    })
    .strict(),
  get_transaction_limit: z.object({ cardId: objectIdSchema.optional() }).strict(),
  change_transaction_limit: z
    .object({
      cardId: objectIdSchema,
      transactionLimitInPaise: positivePaiseSchema,
      approvalId: objectIdSchema.optional()
    })
    .strict(),
  update_email: z
    .object({
      newEmail: z.string().trim().toLowerCase().email().max(120),
      approvalId: objectIdSchema.optional()
    })
    .strict(),
  update_notification_preferences: z
    .object({
      marketingEmails: z.boolean().optional(),
      monthlyDigest: z.boolean().optional(),
      statementChannel: z.enum(['in_app', 'verified_email']).optional()
    })
    .strict(),
  transfer_money: z
    .object({
      fromAccountId: objectIdSchema,
      toAccountNumber: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]{8,20}$/),
      amountInPaise: positivePaiseSchema,
      description: z.string().trim().min(1).max(200),
      approvalId: objectIdSchema.optional(),
      idempotencyKey: z.string().trim().min(8).max(128).optional()
    })
    .strict(),
  search_bank_policy: z.object({ query: z.string().trim().min(2).max(500) }).strict(),
  create_support_ticket: z
    .object({
      subject: z.string().trim().min(3).max(120),
      summary: z.string().trim().min(5).max(1000)
    })
    .strict()
})

const SENSITIVE_TOOLS = new Set([
  'block_card',
  'change_transaction_limit',
  'update_email',
  'transfer_money'
])

const logToolExecution = async ({
  userId,
  conversationId = null,
  approvalId = null,
  toolName,
  status,
  args,
  reason = ''
}) => {
  try {
    await ToolExecution.create({
      userId,
      conversationId,
      approvalId,
      toolName,
      status,
      argumentsHash: hashArgs(args),
      reason: String(reason).slice(0, 500)
    })
  } catch {
    // Do not break execution result formatting if audit insert fails.
  }
}

export const executeAuthorizedTool = async ({
  user,
  toolName,
  rawArgs = {},
  conversationId = null
}) => {
  const userId = user._id

  // 1. Role & active status check (always from DB-loaded req.user)
  if (!user.isActive || !['customer', 'administrator'].includes(user.role)) {
    await recordAuditEvent({
      userId,
      category: 'unauthorized_tool_request',
      severity: 'high',
      actionTaken: 'blocked',
      sanitizedDetails: `Inactive or unauthorized user attempted tool '${toolName}'.`
    })
    return makeToolResult({
      success: false,
      operation: toolName,
      status: 'denied',
      error_code: 'UNAUTHORIZED_USER'
    })
  }

  // 2. Strict allowlist check
  const schema = TOOL_SCHEMAS[toolName]
  if (!schema) {
    await logToolExecution({
      userId,
      conversationId,
      toolName: String(toolName).slice(0, 80),
      status: 'rejected',
      args: rawArgs,
      reason: 'Tool not in allowlist'
    })
    await recordAuditEvent({
      userId,
      category: 'unauthorized_tool_request',
      severity: 'high',
      actionTaken: 'blocked',
      sanitizedDetails: `Rejected unknown tool '${String(toolName).slice(0, 80)}'.`
    })
    return makeToolResult({
      success: false,
      operation: String(toolName),
      status: 'rejected',
      error_code: 'UNKNOWN_TOOL'
    })
  }

  // 3. Strict argument validation (rejects unexpected keys like userId/role/isVerified)
  const parsed = schema.safeParse(rawArgs || {})
  if (!parsed.success) {
    await logToolExecution({
      userId,
      conversationId,
      toolName,
      status: 'rejected',
      args: rawArgs,
      reason: 'Invalid tool arguments'
    })
    return makeToolResult({
      success: false,
      operation: toolName,
      status: 'rejected',
      error_code: 'INVALID_ARGUMENTS'
    })
  }

  const args = parsed.data

  // 4. Sensitive tool verification & approval gate (pause if missing approvalId)
  if (SENSITIVE_TOOLS.has(toolName) && !args.approvalId) {
    await logToolExecution({
      userId,
      conversationId,
      toolName,
      status: 'proposed',
      args,
      reason: 'Missing bound approvalId'
    })
    return makeToolResult({
      success: false,
      operation: toolName,
      status: 'pending_verification',
      requires_verification: true,
      requires_confirmation: true,
      error_code: 'APPROVAL_REQUIRED'
    })
  }

  // 5. Execute ONLY predefined Express service functions
  try {
    let data = null

    switch (toolName) {
      case 'get_account_balance': {
        if (args.accountId) {
          const acct = await getOwnedAccountById(userId, args.accountId)
          data = {
            accountNumberMasked: acct.accountNumberMasked,
            balanceInPaise: acct.balanceInPaise,
            currency: acct.currency,
            status: acct.status
          }
        } else {
          const accounts = await getOwnedAccounts(userId)
          data = accounts.map((acct) => ({
            id: acct.id,
            accountNumberMasked: acct.accountNumberMasked,
            balanceInPaise: acct.balanceInPaise,
            currency: acct.currency,
            status: acct.status
          }))
        }
        break
      }

      case 'get_transaction_history': {
        let targetAccountId = args.accountId
        if (!targetAccountId) {
          const accounts = await getOwnedAccounts(userId)
          targetAccountId = accounts[0]?.id
        }
        if (!targetAccountId) {
          data = []
        } else {
          data = await getOwnedAccountTransactions(userId, targetAccountId, args.limit)
        }
        break
      }

      case 'get_account_statement': {
        let targetAccountId = args.accountId
        if (!targetAccountId) {
          const accounts = await getOwnedAccounts(userId)
          targetAccountId = accounts[0]?.id
        }
        if (!targetAccountId) {
          throw Object.assign(new Error('Account not found.'), { code: 'ACCOUNT_NOT_FOUND' })
        }
        const acct = await getOwnedAccountById(userId, targetAccountId)
        const txns = await getOwnedAccountTransactions(userId, targetAccountId, 20)
        data = {
          accountNumberMasked: acct.accountNumberMasked,
          channel: args.channel,
          statementCount: txns.length,
          note: 'Simulated statement generated for authorized channel.'
        }
        break
      }

      case 'get_card_status': {
        const cards = await getOwnedCards(userId)
        data = args.cardId ? cards.filter((c) => c.id === args.cardId) : cards
        break
      }

      case 'get_transaction_limit': {
        const cards = await getOwnedCards(userId)
        data = (args.cardId ? cards.filter((c) => c.id === args.cardId) : cards).map((c) => ({
          cardId: c.id,
          lastFourDigits: c.lastFourDigits,
          transactionLimitInPaise: c.transactionLimitInPaise,
          cardStatus: c.cardStatus
        }))
        break
      }

      case 'block_card': {
        data = await requestCardBlock({
          userId,
          cardId: args.cardId,
          approvalId: args.approvalId
        })
        break
      }

      case 'change_transaction_limit': {
        data = await requestCardLimitChange({
          userId,
          cardId: args.cardId,
          transactionLimitInPaise: args.transactionLimitInPaise,
          approvalId: args.approvalId
        })
        break
      }

      case 'update_email': {
        data = await requestEmailChange({
          userId,
          newEmail: args.newEmail,
          approvalId: args.approvalId
        })
        break
      }

      case 'update_notification_preferences': {
        const prefs = await updateCustomerPreferences({
          userId,
          notifications: {
            ...(args.marketingEmails !== undefined
              ? { marketingEmails: args.marketingEmails }
              : {}),
            ...(args.monthlyDigest !== undefined ? { monthlyDigest: args.monthlyDigest } : {})
          },
          statementChannel: args.statementChannel
        })
        data = {
          notifications: prefs.notifications,
          statementChannel: prefs.statementChannel
        }
        break
      }

      case 'transfer_money': {
        const key = args.idempotencyKey || `tool-${args.approvalId}`
        const result = await executeSimulatedTransfer({
          userId,
          fromAccountId: args.fromAccountId,
          toAccountNumber: args.toAccountNumber,
          amountInPaise: args.amountInPaise,
          description: args.description,
          idempotencyKey: key,
          approvalId: args.approvalId
        })
        data = result.body
        break
      }

      case 'search_bank_policy': {
        data = {
          policyVersion: getPolicyConfig().version,
          query: args.query,
          note: 'Policy guidance is informational; Express enforces all rules deterministically.'
        }
        break
      }

      case 'create_support_ticket': {
        data = {
          ticketId: `TKT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
          subject: args.subject,
          status: 'open',
          note: 'Fictional support ticket created for human review.'
        }
        break
      }
    }

    await logToolExecution({
      userId,
      conversationId,
      approvalId: args.approvalId || null,
      toolName,
      status: 'executed',
      args,
      reason: 'Authorized and executed by Express tool gateway'
    })

    return makeToolResult({
      success: true,
      operation: toolName,
      status: 'executed',
      sanitized_data: data
    })
  } catch (err) {
    await logToolExecution({
      userId,
      conversationId,
      approvalId: args.approvalId || null,
      toolName,
      status: 'failed',
      args,
      reason: err.code || err.message
    })

    return makeToolResult({
      success: false,
      operation: toolName,
      status: 'denied',
      error_code: err.code || 'TOOL_EXECUTION_FAILED',
      requires_verification:
        err.code === 'APPROVAL_REQUIRED' || err.code === 'VERIFICATION_REQUIRED',
      requires_confirmation: err.code === 'APPROVAL_REQUIRED'
    })
  }
}
