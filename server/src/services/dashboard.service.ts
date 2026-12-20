import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export type SalesTimeframe = 'daily' | 'weekly' | 'monthly'

const VALID_TIMEFRAMES = new Set<SalesTimeframe>(['daily', 'weekly', 'monthly'])

export const parseSalesTimeframe = (value: unknown): SalesTimeframe => {
	if (typeof value === 'string') {
		const normalized = value.toLowerCase() as SalesTimeframe
		if (VALID_TIMEFRAMES.has(normalized)) {
			return normalized
		}
	}
	return 'weekly'
}

const getBucketStartDate = (
	timestamp: Date,
	timeframe: SalesTimeframe,
): Date => {
	const year = timestamp.getUTCFullYear()
	const month = timestamp.getUTCMonth()
	const date = timestamp.getUTCDate()

	if (timeframe === 'daily') {
		return new Date(Date.UTC(year, month, date))
	}

	if (timeframe === 'weekly') {
		const dayOfWeek = timestamp.getUTCDay()
		const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
		return new Date(Date.UTC(year, month, date + diffToMonday))
	}

	return new Date(Date.UTC(year, month, 1))
}

const roundCurrency = (value: number): number =>
	Math.round((value + Number.EPSILON) * 100) / 100

const calculateChangePercentage = (
	current: number,
	previous: number | null,
): number => {
	if (previous === null || previous === 0) {
		return 0
	}
	return roundCurrency(((current - previous) / previous) * 100)
}

export const getDashboardMetrics = async (
	userId: string,
	timeframe: SalesTimeframe = 'weekly',
) => {
	// Query only marketplace Sales and Purchases (linked to Products).
	// Auctions and Bids live in separate tables and never write to Sales or Purchases.
	const [sales, purchases] = await Promise.all([
		prisma.sales.findMany({
			where: {
				product: {
					userId,
				},
			},
			include: {
				product: true,
			},
			orderBy: {
				timestamp: 'asc',
			},
		}),
		prisma.purchases.findMany({
			where: {
				userId,
			},
			include: {
				product: {
					select: {
						productCategory: true,
					},
				},
			},
			orderBy: {
				timestamp: 'asc',
			},
		}),
	])

	// 1. Popular Products sold from the user's inventory
	const productSalesMap = new Map<
		string,
		{
			product: (typeof sales)[number]['product']
			totalSold: number
			totalRevenue: number
		}
	>()

	for (const sale of sales) {
		const existing = productSalesMap.get(sale.productId)
		if (existing) {
			existing.totalSold += sale.quantity
			existing.totalRevenue += sale.totalAmount
		} else {
			productSalesMap.set(sale.productId, {
				product: sale.product,
				totalSold: sale.quantity,
				totalRevenue: sale.totalAmount,
			})
		}
	}

	const popularProducts = Array.from(productSalesMap.values())
		.filter((entry) => entry.totalSold > 0)
		.sort((a, b) => {
			if (b.totalSold !== a.totalSold) {
				return b.totalSold - a.totalSold
			}
			return b.totalRevenue - a.totalRevenue
		})
		.slice(0, 15)
		.map((entry) => ({
			...entry.product,
			totalSold: entry.totalSold,
			totalRevenue: roundCurrency(entry.totalRevenue),
		}))

	// 2. Sales Summary grouped by requested timeframe (daily, weekly, monthly)
	const salesBuckets = new Map<
		string,
		{ totalValue: number; totalQuantity: number }
	>()

	for (const sale of sales) {
		const bucketKey = getBucketStartDate(
			sale.timestamp,
			timeframe,
		).toISOString()
		const existing = salesBuckets.get(bucketKey)
		if (existing) {
			existing.totalValue += sale.totalAmount
			existing.totalQuantity += sale.quantity
		} else {
			salesBuckets.set(bucketKey, {
				totalValue: sale.totalAmount,
				totalQuantity: sale.quantity,
			})
		}
	}

	const sortedSalesBuckets = Array.from(salesBuckets.entries()).sort(
		([dateA], [dateB]) => dateA.localeCompare(dateB),
	)

	const salesSummary = sortedSalesBuckets.map(([date, bucket], index) => {
		const previousValue =
			index > 0 ? sortedSalesBuckets[index - 1][1].totalValue : null
		return {
			salesSummaryId: `${timeframe}-${date}`,
			totalValue: roundCurrency(bucket.totalValue),
			totalQuantity: bucket.totalQuantity,
			changePercentage: calculateChangePercentage(
				bucket.totalValue,
				previousValue,
			),
			date,
		}
	})

	// 3. Purchase Summary grouped chronologically by day
	const purchaseBuckets = new Map<
		string,
		{ totalPurchased: number; totalQuantity: number }
	>()

	for (const purchase of purchases) {
		const bucketKey = getBucketStartDate(
			purchase.timestamp,
			'daily',
		).toISOString()
		const existing = purchaseBuckets.get(bucketKey)
		if (existing) {
			existing.totalPurchased += purchase.totalCost
			existing.totalQuantity += purchase.quantity
		} else {
			purchaseBuckets.set(bucketKey, {
				totalPurchased: purchase.totalCost,
				totalQuantity: purchase.quantity,
			})
		}
	}

	const sortedPurchaseBuckets = Array.from(purchaseBuckets.entries()).sort(
		([dateA], [dateB]) => dateA.localeCompare(dateB),
	)

	const purchaseSummary = sortedPurchaseBuckets.map(([date, bucket], index) => {
		const previousValue =
			index > 0 ? sortedPurchaseBuckets[index - 1][1].totalPurchased : null
		return {
			purchaseSummaryId: `purchase-${date}`,
			totalPurchased: roundCurrency(bucket.totalPurchased),
			totalQuantity: bucket.totalQuantity,
			changePercentage: calculateChangePercentage(
				bucket.totalPurchased,
				previousValue,
			),
			date,
		}
	})

	// 4. Expense Breakdown by productCategory from the user's actual Purchases
	const categoryTotals = new Map<
		string,
		{ amount: number; latestDate: Date }
	>()
	const orderKeys = new Set<string>()
	let totalExpenses = 0

	for (const purchase of purchases) {
		const category =
			purchase.product.productCategory?.trim() || 'Uncategorized'
		totalExpenses += purchase.totalCost
		orderKeys.add(purchase.orderId ?? purchase.purchaseId)

		const existing = categoryTotals.get(category)
		if (existing) {
			existing.amount += purchase.totalCost
			if (purchase.timestamp > existing.latestDate) {
				existing.latestDate = purchase.timestamp
			}
		} else {
			categoryTotals.set(category, {
				amount: purchase.totalCost,
				latestDate: purchase.timestamp,
			})
		}
	}

	const expenseByCategorySummary = Array.from(categoryTotals.entries())
		.sort(([, a], [, b]) => b.amount - a.amount)
		.map(([category, data]) => ({
			expenseByCategorySummaryId: `expense-category-${category}`,
			category,
			amount: roundCurrency(data.amount).toString(),
			date: data.latestDate.toISOString(),
		}))

	const latestPurchasePoint =
		purchaseSummary.length > 0
			? purchaseSummary[purchaseSummary.length - 1]
			: null

	const expenseSummary =
		purchases.length > 0
			? [
					{
						expenseSummaryId: `expense-summary-${userId}`,
						totalExpenses: roundCurrency(totalExpenses),
						averageExpense: roundCurrency(
							totalExpenses / Math.max(orderKeys.size, 1),
						),
						changePercentage: latestPurchasePoint?.changePercentage ?? 0,
						date:
							purchases[purchases.length - 1].timestamp.toISOString(),
					},
				]
			: []

	return {
		popularProducts,
		salesSummary,
		purchaseSummary,
		expenseSummary,
		expenseByCategorySummary,
	}
}
