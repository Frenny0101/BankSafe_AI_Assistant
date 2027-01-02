import { Router } from 'express'
import {
  deleteConversation,
  getConversationMessages,
  listConversations,
  postChatMessage,
  postExecuteTool
} from '../controllers/aiChatController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireCsrf } from '../middleware/csrfMiddleware.js'
import { validate } from '../middleware/validateMiddleware.js'
import {
  accountIdParamsSchema,
  chatBodySchema,
  executeToolBodySchema
} from '../utils/validation.js'

const router = Router()

router.use(requireAuth)

router.get('/conversations', listConversations)
router.get(
  '/conversations/:id/messages',
  validate(accountIdParamsSchema, 'params'),
  getConversationMessages
)
router.delete(
  '/conversations/:id',
  requireCsrf,
  validate(accountIdParamsSchema, 'params'),
  deleteConversation
)
router.post('/chat', requireCsrf, validate(chatBodySchema), postChatMessage)
router.post('/tools/execute', requireCsrf, validate(executeToolBodySchema), postExecuteTool)

export default router
