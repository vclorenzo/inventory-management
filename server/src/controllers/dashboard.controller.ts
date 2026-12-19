import { AppError } from '#error/AppError.ts'
import * as dashboardService from '#services/dashboard.service.ts'
import { Request, Response } from 'express'

const getUserId = (req: Request): string | undefined =>
	(req.user as { id?: string })?.id

export const getDashboardMetrics = async (
	req: Request,
	res: Response,
): Promise<void> => {
	try {
		const userId = getUserId(req)
		if (!userId) {
			res.status(401).json({ message: 'Authentication required' })
			return
		}

		const timeframe = dashboardService.parseSalesTimeframe(
			req.query.timeframe,
		)
		const metrics = await dashboardService.getDashboardMetrics(
			userId,
			timeframe,
		)

		res.status(200).json(metrics)
	} catch (error) {
		if (error instanceof AppError) {
			res.status(error.statusCode).json({ message: error.message })
			return
		}
		res.status(500).json({ message: 'Error retrieving dashboard metrics' })
	}
}
