import { Router } from 'express'
import { requestApproval } from '../controllers/approvalController.js'
import { getActiveBankingPolicies } from '../controllers/policyController.js'
import {
  confirmVerification,
  startVerification
} from '../controllers/verificationController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireCsrf } from '../middleware/csrfMiddleware.js'
import { validate } from '../middleware/validateMiddleware.js'
import {
  completeVerificationBodySchema,
  createApprovalBodySchema,
  createVerificationBodySchema
} from '../utils/validation.js'

const router = Router()

router.use(requireAuth)

router.get('/policies', getActiveBankingPolicies)

router.post(
  '/verification/sessions',
  requireCsrf,
  validate(createVerificationBodySchema),
  startVerification
)
router.post(
  '/verification/confirm',
  requireCsrf,
  validate(completeVerificationBodySchema),
  confirmVerification
)

router.post(
  '/approvals',
  requireCsrf,
  validate(createApprovalBodySchema),
  requestApproval
)

export default router
