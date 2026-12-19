'use client'

import BidsHistory from '@/components/history/BidsHistory'
import Header from '@/components/layout/Header'
import PurchasesHistory from '@/components/history/PurchasesHistory'
import Tabs from '@/components/ui/Tabs'

export default function History() {
	return (
		<div>
			<div className="mb-5">
				<Header name="History" />
				<p className="mb-4 text-sm text-gray-500">
					Track your bids and past purchases in one place.
				</p>
				<Tabs
					tabs={[
						{
							label: 'Purchases',
							content: <PurchasesHistory />,
						},
						{
							label: 'Bids',
							content: <BidsHistory />,
						},
					]}
				/>
			</div>
		</div>
	)
}
