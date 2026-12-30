import { Router } from 'express'
import { login, logout, me, register } from '../controllers/authController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireCsrf } from '../middleware/csrfMiddleware.js'
import { authLimiter } from '../middleware/rateLimitMiddleware.js'
import { validate } from '../middleware/validateMiddleware.js'
import { loginBodySchema, registerBodySchema } from '../utils/validation.js'

const router = Router()

router.post('/register', authLimiter, validate(registerBodySchema), register)
router.post('/login', authLimiter, validate(loginBodySchema), login)
router.post('/logout', requireAuth, requireCsrf, logout)
router.get('/me', requireAuth, me)

export default router
