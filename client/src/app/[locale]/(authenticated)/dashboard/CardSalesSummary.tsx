'use client'
import { useGetDashboardMetricsQuery } from '@/state/internal/dashboardApi'
import { CircularProgress } from '@mui/material'
import { TrendingUp } from 'lucide-react'
import React, { useState } from 'react'
import {
	Bar,
	BarChart,
	CartesianGrid,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts'

const CardSalesSummary = () => {
	const { data, isLoading } = useGetDashboardMetricsQuery()
	const salesData = data?.salesSummary || []

	const [timeframe, setTimeframe] = useState('weekly')

	const totalValueSum =
		salesData.reduce((acc, curr) => acc + curr.totalValue, 0) || 0

	const averageChangePercentage =
		salesData.reduce((acc, curr, _, array) => {
			return acc + curr.changePercentage! / array.length
		}, 0) || 0

	const highestValueData = salesData.reduce((acc, curr) => {
		return acc.totalValue > curr.totalValue ? acc : curr
	}, salesData[0] || {})

	const highestValueDate = highestValueData.date
		? new Date(highestValueData.date).toLocaleDateString('en-US', {
				month: 'numeric',
				day: 'numeric',
				year: '2-digit',
			})
		: 'N/A'

	return (
		<div className="row-span-3 xl:row-span-6 h-full bg-white shadow-md rounded-2xl flex flex-col justify-between min-w-0 w-full min-h-0 overflow-hidden">
			{isLoading ? (
				<div className="m-5">
					<CircularProgress />
				</div>
			) : (
				<>
					{/* HEADER */}
					<div className="min-w-0 shrink-0">
						<h2 className="text-lg font-semibold mb-2 px-4 sm:px-7 pt-5">
							Sales Summary
						</h2>
						<hr />
					</div>

					{/* BODY */}
					<div className="flex flex-col flex-1 min-h-0 min-w-0">
						{/* BODY HEADER */}
						<div className="flex flex-wrap justify-between items-center gap-3 mb-4 px-4 sm:px-7 mt-5 shrink-0">
							<div className="text-lg font-medium min-w-0">
								<p className="text-xs text-gray-400">Value</p>
								<div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
									<span className="text-2xl font-extrabold">
										$
										{(totalValueSum / 1000000).toLocaleString('en', {
											maximumFractionDigits: 2,
										})}
										m
									</span>
									<span className="text-green-500 text-sm whitespace-nowrap">
										<TrendingUp className="inline w-4 h-4 mr-1" />
										{averageChangePercentage.toFixed(2)}%
									</span>
								</div>
							</div>
							<select
								className="shadow-sm border border-gray-300 bg-white p-2 rounded shrink-0 max-w-full"
								value={timeframe}
								onChange={(e) => {
									setTimeframe(e.target.value)
								}}
							>
								<option value="daily">Daily</option>
								<option value="weekly">Weekly</option>
								<option value="monthly">Monthly</option>
							</select>
						</div>
						{/* CHART — fills remaining card space */}
						<div className="w-full min-w-0 flex-1 min-h-0 px-2 sm:px-7 pb-2">
							<ResponsiveContainer width="100%" height="100%">
								<BarChart
									data={salesData}
									margin={{ top: 0, right: 8, left: -20, bottom: 0 }}
								>
									<CartesianGrid strokeDasharray="" vertical={false} />
									<XAxis
										dataKey="date"
										tickFormatter={(value) => {
											const date = new Date(value)
											return `${date.getMonth() + 1}/${date.getDate()}`
										}}
									/>
									<YAxis
										tickFormatter={(value) => {
											return `$${(value / 1000000).toFixed(0)}m`
										}}
										tick={{ fontSize: 12, dx: -1 }}
										tickLine={false}
										axisLine={false}
										width={48}
									/>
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
									<Bar
										dataKey="totalValue"
										fill="#3182ce"
										barSize={10}
										radius={[10, 10, 0, 0]}
									/>
								</BarChart>
							</ResponsiveContainer>
						</div>
					</div>

					{/* FOOTER */}
					<div className="min-w-0 shrink-0">
						<hr />
						<div className="flex flex-wrap justify-between items-center gap-2 mt-4 text-sm px-4 sm:px-7 mb-4">
							<p className="shrink-0">{salesData.length || 0} days</p>
							<p className="text-sm break-words">
								Highest Sales Date:{' '}
								<span className="font-bold">{highestValueDate}</span>
							</p>
						</div>
					</div>
				</>
			)}
		</div>
	)
}

export default CardSalesSummary
