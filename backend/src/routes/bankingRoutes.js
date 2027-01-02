import { Router } from 'express'
import {
  blockMyCard,
  createTransfer,
  getMyAccount,
  getMyAccountBalance,
  getMyPreferences,
  listMyAccounts,
  listMyAccountTransactions,
  listMyCards,
  patchMyPreferences,
  postEmailChangeRequest,
  unblockMyCard,
  updateMyCardLimit
} from '../controllers/bankingController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireCsrf } from '../middleware/csrfMiddleware.js'
import { validate } from '../middleware/validateMiddleware.js'
import {
  accountIdParamsSchema,
  blockCardBodySchema,
  cardIdParamsSchema,
  emailChangeBodySchema,
  transferBodySchema,
  updateCardLimitBodySchema,
  updatePreferencesBodySchema
} from '../utils/validation.js'

const router = Router()

router.use(requireAuth)

// Accounts
router.get('/accounts', listMyAccounts)
router.get('/accounts/:id', validate(accountIdParamsSchema, 'params'), getMyAccount)
router.get(
  '/accounts/:id/balance',
  validate(accountIdParamsSchema, 'params'),
  getMyAccountBalance
)
router.get(
  '/accounts/:id/transactions',
  validate(accountIdParamsSchema, 'params'),
  listMyAccountTransactions
)

// Cards
router.get('/cards', listMyCards)
router.post(
  '/cards/:id/block',
  requireCsrf,
  validate(cardIdParamsSchema, 'params'),
  validate(blockCardBodySchema),
  blockMyCard
)
router.post(
  '/cards/:id/unblock',
  requireCsrf,
  validate(cardIdParamsSchema, 'params'),
  validate(blockCardBodySchema),
  unblockMyCard
)
router.patch(
  '/cards/:id/limit',
  requireCsrf,
  validate(cardIdParamsSchema, 'params'),
  validate(updateCardLimitBodySchema),
  updateMyCardLimit
)

// Transfers
router.post('/transfers', requireCsrf, validate(transferBodySchema), createTransfer)

// Customer preferences & email change
router.get('/preferences', getMyPreferences)
router.patch(
  '/preferences',
  requireCsrf,
  validate(updatePreferencesBodySchema),
  patchMyPreferences
)
router.post(
  '/preferences/email-change',
  requireCsrf,
  validate(emailChangeBodySchema),
  postEmailChangeRequest
)

export default router
