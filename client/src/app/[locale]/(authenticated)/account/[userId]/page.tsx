'use client'

import Header from '@/components/layout/Header'
import Tabs from '@/components/ui/Tabs'
import { CircularProgress } from '@mui/material'
import ProductsCatalog from '@/components/products/ProductsCatalog'
import Reviews from '@/components/products/Reviews'
import ProfileBanner from '@/components/profile/ProfileBanner'
import { useUser } from '@/hooks/useUser'
import { useParams } from 'next/navigation'

function SellerAccount() {
	const params = useParams<{ userId: string }>()
	const userId = params.userId ?? ''

	const { user, isLoading: isUserLoading, isError: hasUserError } =
		useUser(userId)

	if (!userId) {
		return (
			<div className="py-4 text-center text-red-500">
				Seller not found
			</div>
		)
	}

	if (isUserLoading) {
		return (
			<div className="flex justify-center py-8">
				<CircularProgress />
			</div>
		)
	}

	if (hasUserError || !user) {
		return (
			<div className="py-4 text-center text-red-500">
				Failed to fetch seller account
			</div>
		)
	}

	return (
		<div className="w-full">
			<Header name={`${user.name}'s Account`} />
			<div className="mt-5 overflow-x-auto shadow-md">
				<div className="min-w-full rounded-lg bg-white">
					<ProfileBanner userId={userId} />
				</div>
				<Tabs
					tabs={[
						{
							label: 'Listings',
							content: (
								<ProductsCatalog userId={userId} />
							),
						},
						{
							label: 'Reviews',
							content: (
								<div className="filter-panel mb-24">
									<Reviews userId={userId} />
								</div>
							),
						},
					]}
				/>
			</div>
		</div>
	)
}

export default SellerAccount
