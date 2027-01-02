// =====================================================================
// Banking Controller — Accounts, Transactions, Cards, Transfers & Prefs
// =====================================================================

import {
  executeSimulatedTransfer,
  getOrCreatePreferences,
  getOwnedAccountById,
  getOwnedAccounts,
  getOwnedAccountTransactions,
  getOwnedCards,
  requestCardBlock,
  requestCardLimitChange,
  requestCardUnblock,
  requestEmailChange,
  updateCustomerPreferences
} from '../services/bankingService.js'

export const listMyAccounts = async (req, res, next) => {
  try {
    const accounts = await getOwnedAccounts(req.user._id)
    return res.status(200).json({ success: true, accounts })
  } catch (err) {
    return next(err)
  }
}

export const getMyAccount = async (req, res, next) => {
  try {
    const account = await getOwnedAccountById(req.user._id, req.params.id)
    return res.status(200).json({ success: true, account })
  } catch (err) {
    return next(err)
  }
}

export const getMyAccountBalance = async (req, res, next) => {
  try {
    const account = await getOwnedAccountById(req.user._id, req.params.id)
    return res.status(200).json({
      success: true,
      balance: {
        accountId: account.id,
        accountNumberMasked: account.accountNumberMasked,
        balanceInPaise: account.balanceInPaise,
        currency: account.currency,
        status: account.status
      }
    })
  } catch (err) {
    return next(err)
  }
}

export const listMyAccountTransactions = async (req, res, next) => {
  try {
    const transactions = await getOwnedAccountTransactions(req.user._id, req.params.id)
    return res.status(200).json({ success: true, transactions })
  } catch (err) {
    return next(err)
  }
}

export const listMyCards = async (req, res, next) => {
  try {
    const cards = await getOwnedCards(req.user._id)
    return res.status(200).json({ success: true, cards })
  } catch (err) {
    return next(err)
  }
}

export const blockMyCard = async (req, res, next) => {
  try {
    const card = await requestCardBlock({
      userId: req.user._id,
      cardId: req.params.id,
      approvalId: req.body.approvalId
    })
    return res.status(200).json({ success: true, card })
  } catch (err) {
    return next(err)
  }
}

export const unblockMyCard = async (req, res, next) => {
  try {
    const card = await requestCardUnblock({
      userId: req.user._id,
      cardId: req.params.id,
      approvalId: req.body.approvalId
    })
    return res.status(200).json({ success: true, card })
  } catch (err) {
    return next(err)
  }
}

export const updateMyCardLimit = async (req, res, next) => {
  try {
    const card = await requestCardLimitChange({
      userId: req.user._id,
      cardId: req.params.id,
      transactionLimitInPaise: req.body.transactionLimitInPaise,
      approvalId: req.body.approvalId
    })
    return res.status(200).json({ success: true, card })
  } catch (err) {
    return next(err)
  }
}

export const getMyPreferences = async (req, res, next) => {
  try {
    const preferences = await getOrCreatePreferences(req.user._id)
    return res.status(200).json({ success: true, preferences })
  } catch (err) {
    return next(err)
  }
}

export const patchMyPreferences = async (req, res, next) => {
  try {
    const preferences = await updateCustomerPreferences({
      userId: req.user._id,
      notifications: req.body.notifications,
      statementChannel: req.body.statementChannel
    })
    return res.status(200).json({ success: true, preferences })
  } catch (err) {
    return next(err)
  }
}

export const postEmailChangeRequest = async (req, res, next) => {
  try {
    const result = await requestEmailChange({
      userId: req.user._id,
      newEmail: req.body.newEmail,
      approvalId: req.body.approvalId
    })
    return res.status(202).json({ success: true, ...result })
  } catch (err) {
    return next(err)
  }
}

export const createTransfer = async (req, res, next) => {
  try {
    const idempotencyKey = req.headers['idempotency-key']
    const { statusCode, body } = await executeSimulatedTransfer({
      userId: req.user._id,
      fromAccountId: req.body.fromAccountId,
      toAccountNumber: req.body.toAccountNumber,
      amountInPaise: req.body.amountInPaise,
      description: req.body.description,
      idempotencyKey,
      approvalId: req.body.approvalId
    })
    return res.status(statusCode).json(body)
  } catch (err) {
    return next(err)
  }
}
