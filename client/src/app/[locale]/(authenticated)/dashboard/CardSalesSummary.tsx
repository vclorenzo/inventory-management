'use client'
import { useGetDashboardMetricsQuery } from '@/state/internal/dashboardApi'
import { SalesTimeframe } from '@/types/pages/DashboardMetrics'
import { formatCompactPeso, formatPeso } from '@/utils/currency'
import { CircularProgress } from '@mui/material'
import { TrendingDown, TrendingUp } from 'lucide-react'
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

const formatAxisDate = (isoDate: string, timeframe: SalesTimeframe): string => {
	const date = new Date(isoDate)
	if (timeframe === 'monthly') {
		return date.toLocaleDateString('en-US', {
			month: 'short',
			year: '2-digit',
			timeZone: 'UTC',
		})
	}
	return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`
}

const formatTooltipDate = (
	isoDate: string,
	timeframe: SalesTimeframe,
): string => {
	const date = new Date(isoDate)
	if (timeframe === 'monthly') {
		return date.toLocaleDateString('en-US', {
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC',
		})
	}
	const formatted = date.toLocaleDateString('en-US', {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC',
	})
	return timeframe === 'weekly' ? `Week of ${formatted}` : formatted
}

const formatHighestDate = (
	isoDate: string | undefined,
	timeframe: SalesTimeframe,
): string => {
	if (!isoDate) return 'N/A'
	const date = new Date(isoDate)
	if (timeframe === 'monthly') {
		return date.toLocaleDateString('en-US', {
			month: 'short',
			year: 'numeric',
			timeZone: 'UTC',
		})
	}
	return date.toLocaleDateString('en-US', {
		month: 'numeric',
		day: 'numeric',
		year: '2-digit',
		timeZone: 'UTC',
	})
}

const getPeriodUnitLabel = (
	count: number,
	timeframe: SalesTimeframe,
): string => {
	if (timeframe === 'daily') return count === 1 ? 'day' : 'days'
	if (timeframe === 'weekly') return count === 1 ? 'week' : 'weeks'
	return count === 1 ? 'month' : 'months'
}

const CardSalesSummary = () => {
	const [timeframe, setTimeframe] = useState<SalesTimeframe>('weekly')
	const { data, isLoading, isFetching } =
		useGetDashboardMetricsQuery(timeframe)
	const salesData = data?.salesSummary ?? []

	const totalValueSum = salesData.reduce(
		(acc, curr) => acc + curr.totalValue,
		0,
	)

	const latestChangePercentage =
		salesData.length > 1
			? (salesData[salesData.length - 1]?.changePercentage ?? 0)
			: 0

	const highestValueData = salesData.reduce<
		(typeof salesData)[number] | undefined
	>((acc, curr) => {
		if (!acc || curr.totalValue > acc.totalValue) {
			return curr
		}
		return acc
	}, undefined)

	const highestValueDate = formatHighestDate(
		highestValueData?.date,
		timeframe,
	)

	const isPositiveTrend = latestChangePercentage >= 0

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
										{formatCompactPeso(totalValueSum)}
									</span>
									{salesData.length > 1 && (
										<span
											className={`text-sm whitespace-nowrap ${
												isPositiveTrend
													? 'text-green-500'
													: 'text-red-500'
											}`}
										>
											{isPositiveTrend ? (
												<TrendingUp className="inline w-4 h-4 mr-1" />
											) : (
												<TrendingDown className="inline w-4 h-4 mr-1" />
											)}
											{Math.abs(latestChangePercentage).toFixed(2)}%
										</span>
									)}
								</div>
							</div>
							<select
								className="form-control w-auto shrink-0 max-w-full"
								value={timeframe}
								disabled={isFetching}
								onChange={(e) => {
									setTimeframe(e.target.value as SalesTimeframe)
								}}
							>
								<option value="daily">Daily</option>
								<option value="weekly">Weekly</option>
								<option value="monthly">Monthly</option>
							</select>
						</div>

						{/* CHART — fills remaining card space */}
						{salesData.length === 0 ? (
							<div className="flex flex-1 items-center justify-center px-6 text-center text-sm text-gray-500">
								No sales recorded for your products yet.
							</div>
						) : (
							<div className="w-full min-w-0 flex-1 min-h-0 px-2 sm:px-7 pb-2">
								<ResponsiveContainer width="100%" height="100%">
									<BarChart
										data={salesData}
										margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
									>
										<CartesianGrid
											strokeDasharray=""
											vertical={false}
										/>
										<XAxis
											dataKey="date"
											tickFormatter={(value: string) =>
												formatAxisDate(value, timeframe)
											}
										/>
										<YAxis
											tickFormatter={(value: number) =>
												formatCompactPeso(value)
											}
											tick={{ fontSize: 12, dx: -1 }}
											tickLine={false}
											axisLine={false}
											width={64}
										/>
										<Tooltip
											formatter={(value: number) => [
												formatPeso(value),
												'Sales',
											]}
											labelFormatter={(label: string) =>
												formatTooltipDate(label, timeframe)
											}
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
						)}
					</div>

					{/* FOOTER */}
					<div className="min-w-0 shrink-0">
						<hr />
						<div className="flex flex-wrap justify-between items-center gap-2 mt-4 text-sm px-4 sm:px-7 mb-4">
							<p className="shrink-0">
								{salesData.length}{' '}
								{getPeriodUnitLabel(salesData.length, timeframe)}
							</p>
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
