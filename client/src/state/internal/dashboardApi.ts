import { api } from '../api'
import {
	DashboardMetrics,
	SalesTimeframe,
} from '@/types/pages/DashboardMetrics'

export const dashboardApi = api.injectEndpoints({
	endpoints: (builder) => ({
		getDashboardMetrics: builder.query<
			DashboardMetrics,
			SalesTimeframe | void
		>({
			query: (timeframe) => ({
				url: '/dashboard',
				params: { timeframe: timeframe ?? 'weekly' },
			}),
			providesTags: ['DashboardMetrics'],
		}),
	}),
})

export const { useGetDashboardMetricsQuery } = dashboardApi
