import { Router } from 'express'
import { listUsers, updateUser } from '../controllers/adminController.js'
import {
  createPolicy,
  listPolicies,
  reviewPolicy
} from '../controllers/policyAdminController.js'
import {
  getSecurityOverview,
  listSecurityEvents
} from '../controllers/securityMonitoringController.js'
import { requireAuth, requireRole } from '../middleware/authMiddleware.js'
import { requireCsrf } from '../middleware/csrfMiddleware.js'
import { validate } from '../middleware/validateMiddleware.js'
import {
  createPolicyBodySchema,
  listUsersQuerySchema,
  reviewPolicyBodySchema,
  updateUserBodySchema,
  userIdParamsSchema
} from '../utils/validation.js'

const router = Router()

// Deny by default: every admin route requires a valid session AND DB role 'administrator'.
router.use(requireAuth, requireRole('administrator'))

router.get('/users', validate(listUsersQuerySchema, 'query'), listUsers)
router.patch(
  '/users/:id',
  requireCsrf,
  validate(userIdParamsSchema, 'params'),
  validate(updateUserBodySchema, 'body'),
  updateUser
)

// Policy Management (Phase 5)
router.get('/policies', listPolicies)
router.post('/policies', requireCsrf, validate(createPolicyBodySchema), createPolicy)
router.patch(
  '/policies/:id/review',
  requireCsrf,
  validate(userIdParamsSchema, 'params'),
  validate(reviewPolicyBodySchema),
  reviewPolicy
)

// Security Monitoring (Phase 7)
router.get('/security/overview', getSecurityOverview)
router.get('/security/events', listSecurityEvents)

export default router
