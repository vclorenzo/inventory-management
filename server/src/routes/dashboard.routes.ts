import { getDashboardMetrics } from '#controllers/dashboard.controller.ts'
import { authenticateToken } from '#middleware/auth.middleware.ts'
import { Router } from 'express'

const router = Router()

router.use(authenticateToken)

router.get('/', getDashboardMetrics)

export default router
