'use client'
import { useGetDashboardMetricsQuery } from '@/state/internal/dashboardApi'
import { CircularProgress } from '@mui/material'
import { TrendingDown, TrendingUp } from 'lucide-react'
import numeral from 'numeral'
import React from 'react'
import {
	Area,
	AreaChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts'

const CardPurchaseSummary = () => {
	const { data, isLoading } = useGetDashboardMetricsQuery()
	const purchaseData = data?.purchaseSummary || []

	const lastDataPoint = purchaseData[purchaseData.length - 1] || null

	return (
		<div className="col-span-1 row-span-2 flex h-auto w-full min-w-0 flex-col justify-between overflow-visible rounded-2xl bg-white shadow-md md:col-span-2 xl:col-span-1 xl:row-span-3 xl:h-full xl:min-h-0 xl:overflow-hidden">
			{isLoading ? (
				<div className="m-5">
					<CircularProgress />
				</div>
			) : (
				<>
					{/* HEADER */}
					<div className="min-w-0 shrink-0">
						<h2 className="mb-2 px-4 pt-5 text-lg font-semibold sm:px-7">
							Purchase Summary
						</h2>
						<hr />
					</div>

					{/* BODY */}
					<div className="flex min-h-0 min-w-0 flex-1 flex-col">
						{/* BODY HEADER */}
						<div className="mb-4 mt-5 shrink-0 px-4 sm:px-7">
							<p className="text-xs text-gray-400">Purchased</p>
							<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
								<p className="text-2xl font-bold">
									{lastDataPoint
										? numeral(lastDataPoint.totalPurchased).format('$0.00a')
										: '0'}
								</p>
								{lastDataPoint && (
									<p
										className={`flex items-center text-sm ${
											lastDataPoint.changePercentage! >= 0
												? 'text-green-500'
												: 'text-red-500'
										}`}
									>
										{lastDataPoint.changePercentage! >= 0 ? (
											<TrendingUp className="mr-1 h-5 w-5 shrink-0" />
										) : (
											<TrendingDown className="mr-1 h-5 w-5 shrink-0" />
										)}
										{Math.abs(lastDataPoint.changePercentage!)}%
									</p>
								)}
							</div>
						</div>
						{/* CHART */}
						<div className="h-[200px] w-full min-w-0 shrink-0 p-2 xl:h-auto xl:min-h-0 xl:flex-1 xl:shrink">
							<ResponsiveContainer width="100%" height="100%">
								<AreaChart
									data={purchaseData}
									margin={{ top: 0, right: 0, left: -50, bottom: 45 }}
								>
									<XAxis dataKey="date" tick={false} axisLine={false} />
									<YAxis tickLine={false} tick={false} axisLine={false} />
									<Tooltip
										formatter={(value: number) => [
											`$${value.toLocaleString('en')}`,
										]}
										labelFormatter={(label) => {
											const date = new Date(label)
											return date.toLocaleDateString('en-US', {
												year: 'numeric',
												month: 'long',
												day: 'numeric',
											})
										}}
									/>
									<Area
										type="linear"
										dataKey="totalPurchased"
										stroke="#8884d8"
										fill="#8884d8"
										dot={true}
									/>
								</AreaChart>
							</ResponsiveContainer>
						</div>
					</div>
				</>
			)}
		</div>
	)
}

export default CardPurchaseSummary
