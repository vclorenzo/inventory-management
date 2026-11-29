import { ProductStatus } from '@/constants/productStatus'

type meetupLocations = { name: string; address: string; mapLink: string }

export interface Product {
	productId: string
	name: string
	productCategory: string
	brand: string
	condition: string
	price: number
	rating: number | null
	reviewCount?: number
	stockQuantity: number
	status: ProductStatus
	description: string
	paymentMethods: string[]
	meetupLocations: meetupLocations[]
	shippingDetails: string | null
	images: string[]
	userId: string
}

export interface NewProduct {
	name: string
	productCategory: string
	brand: string
	condition: string
	price: number
	stockQuantity: number
	status?: ProductStatus
	description: string
	paymentMethods?: string[]
	meetupLocations?: meetupLocations[]
	shippingDetails?: string | null
	images?: string[]
}

export type ProductFormValues = {
	name: string
	productCategory: string
	brand: string
	condition: string
	price: number
	stockQuantity: number
	status: ProductStatus
	description: string
	paymentMethods: string[]
	meetupLocations: meetupLocations[]
	shippingDetails: string | null
	images: string[]
}

export type ProductImageUploadFile = {
	name: string
	type: string
	size: number
}

export type ProductImageUpload = {
	uploadUrl: string
	publicUrl: string
}

export type UpdateProduct = ProductFormValues & {
	productId: string
}

export type ProductBulkUploadResult = {
	createdCount: number
	errors: ProductCsvRowError[]
}

export type ProductCsvRowError = {
	row: number
	message: string
}
