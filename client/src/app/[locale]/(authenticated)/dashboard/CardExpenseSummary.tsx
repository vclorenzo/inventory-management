'use client'
import { useGetDashboardMetricsQuery } from '@/state/internal/dashboardApi'
import { ExpenseByCategorySummary } from '@/types/pages/DashboardMetrics'
import { CircularProgress } from '@mui/material'
import { TrendingUp } from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'

type ExpenseSums = {
	[category: string]: number
}

const colors = ['#00C49F', '#0088FE', '#FFBB28']

const CardExpenseSummary = () => {
	const { data: dashboardMetrics, isLoading } = useGetDashboardMetricsQuery()

	const expenseSummary = dashboardMetrics?.expenseSummary[0]

	const expenseByCategorySummary =
		dashboardMetrics?.expenseByCategorySummary || []

	const expenseSums = expenseByCategorySummary.reduce(
		(acc: ExpenseSums, item: ExpenseByCategorySummary) => {
			const category = item.category + ' Expenses'
			const amount = parseInt(item.amount, 10)
			if (!acc[category]) acc[category] = 0
			acc[category] += amount
			return acc
		},
		{},
	)

	const expenseCategories = Object.entries(expenseSums).map(
		([name, value]) => ({
			name,
			value,
		}),
	)

	const totalExpenses = expenseCategories.reduce(
		(acc, category: { value: number }) => acc + category.value,
		0,
	)
	const formattedTotalExpenses = totalExpenses.toFixed(2)

	return (
		<div className="col-span-1 row-span-3 flex h-auto w-full min-w-0 flex-col justify-between overflow-visible rounded-2xl bg-white shadow-md md:col-span-2 xl:col-span-1 xl:h-full xl:min-h-0 xl:overflow-hidden">
			{isLoading ? (
				<div className="m-5">
					<CircularProgress />
				</div>
			) : (
				<>
					{/* HEADER */}
					<div className="min-w-0 shrink-0">
						<h2 className="mb-2 px-4 pt-5 text-lg font-semibold sm:px-7">
							Expense Summary
						</h2>
						<hr />
					</div>
					{/* BODY */}
					<div className="flex min-h-0 min-w-0 flex-1 flex-col justify-between gap-2 px-4 sm:pr-7 xl:flex-row xl:px-0 xl:pr-7">
						{/* CHART */}
						<div className="relative h-[160px] w-full min-w-0 shrink-0 basis-3/5 xl:h-auto xl:min-h-0 xl:flex-1 xl:shrink">
							<ResponsiveContainer width="100%" height="100%">
								<PieChart>
									<Pie
										data={expenseCategories}
										innerRadius={50}
										outerRadius={60}
										fill="#8884d8"
										dataKey="value"
										nameKey="name"
										cx="50%"
										cy="50%"
									>
										{expenseCategories.map((entry, index) => (
											<Cell
												key={`cell-${index}`}
												fill={colors[index % colors.length]}
											/>
										))}
									</Pie>
								</PieChart>
							</ResponsiveContainer>
							<div className="pointer-events-none absolute left-1/2 top-1/2 max-w-[85%] -translate-x-1/2 -translate-y-1/2 text-center">
								<span className="break-words text-base font-bold sm:text-xl">
									${formattedTotalExpenses}
								</span>
							</div>
						</div>
						{/* LABELS */}
						<ul className="flex min-w-0 shrink-0 flex-col items-center justify-around gap-3 py-4 xl:items-start">
							{expenseCategories.map((entry, index) => (
								<li
									key={`legend-${index}`}
									className="flex min-w-0 max-w-full items-center text-xs"
								>
									<span
										className="mr-2 h-3 w-3 shrink-0 rounded-full"
										style={{
											backgroundColor: colors[index % colors.length],
										}}
									/>
									<span className="break-words">{entry.name}</span>
								</li>
							))}
						</ul>
					</div>
					{/* FOOTER */}
					<div className="min-w-0 shrink-0">
						<hr />
						{expenseSummary && (
							<div className="mb-4 mt-3 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-7">
								<div className="min-w-0 pt-2">
									<p className="break-words text-sm">
										Average:{' '}
										<span className="font-semibold">
											${expenseSummary.totalExpenses.toFixed(2)}
										</span>
									</p>
								</div>
								<span className="mt-2 flex shrink-0 items-center">
									<TrendingUp className="mr-2 text-green-500" />
									30%
								</span>
							</div>
						)}
					</div>
				</>
			)}
		</div>
	)
}

export default CardExpenseSummary
