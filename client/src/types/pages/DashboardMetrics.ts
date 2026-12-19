import { Product } from '@/types/pages/Products'

export type SalesTimeframe = 'daily' | 'weekly' | 'monthly'

export interface PopularProduct extends Product {
	totalSold: number
	totalRevenue: number
}

export interface SalesSummary {
	salesSummaryId: string
	totalValue: number
	totalQuantity: number
	changePercentage?: number
	date: string
}

export interface PurchaseSummary {
	purchaseSummaryId: string
	totalPurchased: number
	totalQuantity: number
	changePercentage?: number
	date: string
}

export interface ExpenseSummary {
	expenseSummaryId: string
	totalExpenses: number
	averageExpense: number
	changePercentage?: number
	date: string
}

export interface ExpenseByCategorySummary {
	expenseByCategorySummaryId: string
	category: string
	amount: string
	date: string
}

export interface DashboardMetrics {
	popularProducts: PopularProduct[]
	salesSummary: SalesSummary[]
	purchaseSummary: PurchaseSummary[]
	expenseSummary: ExpenseSummary[]
	expenseByCategorySummary: ExpenseByCategorySummary[]
}
