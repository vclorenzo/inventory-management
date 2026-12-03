'use client'
import { useGetDashboardMetricsQuery } from '@/state/internal/dashboardApi'
import { CircularProgress, Rating } from '@mui/material'
import { getProductImageSrc } from '@/utils/productImage'
import { ShoppingBag } from 'lucide-react'
import Image from 'next/image'
import React from 'react'

type Props = {}

const CardPopularProducts = (props: Props) => {
	const { data: dashboardMetrics, isLoading } = useGetDashboardMetricsQuery()
	return (
		<div className="row-span-3 xl:row-span-6 h-[60vh] md:h-full bg-white shadow-md rounded-2xl flex flex-col min-w-0 w-full overflow-hidden">
			{isLoading ? (
				<div className="m-5">
					<CircularProgress />
				</div>
			) : (
				<>
					<h3 className="text-lg font-semibold px-4 sm:px-7 pt-5 pb-2 shrink-0">
						Popular Products
					</h3>
					<hr className="shrink-0" />
					<div className="flex-1 min-h-0 overflow-y-auto pb-4">
						{dashboardMetrics?.popularProducts.map((product) => (
							<div
								key={product.productId}
								className="flex items-center justify-between gap-3 px-4 sm:px-5 py-7 border-b min-w-0"
							>
								<div className="flex items-center gap-3 min-w-0 flex-1">
									<Image
										src={getProductImageSrc(product.images?.[0])}
										alt={product.name}
										width={48}
										height={48}
										className="rounded-lg w-14 h-14 shrink-0"
									/>
									<div className="flex flex-col justify-between gap-1 min-w-0">
										<div className="font-bold text-gray-700 truncate">
											{product.name}
										</div>
										<div className="flex text-sm items-center">
											<span className="font-bold text-blue-500 text-xs">
												${product.price}
											</span>
											<span className="mx-2">|</span>
											<div className="h-4">
												<Rating
													value={product.rating || 0}
													precision={0.5}
													readOnly
												/>
											</div>
										</div>
									</div>
								</div>
								<div className="text-xs flex items-center shrink-0">
									<button className="p-2 rounded-full bg-blue-100 text-blue-600 mr-2">
										<ShoppingBag className="w-4 h-4" />
									</button>
									{Math.round(product.stockQuantity / 1000)}k Sold
								</div>
							</div>
						))}
					</div>
				</>
			)}
		</div>
	)
}

export default CardPopularProducts
