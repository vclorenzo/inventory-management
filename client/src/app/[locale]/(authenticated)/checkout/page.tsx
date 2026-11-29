'use client'

import AddressLine from '@/components/AddressLine'
import Header from '@/components/Header'
import ManageAddressesModal from '@/components/ManageAddressesModal'
import { PAYMENT_METHOD_OPTIONS } from '@/constants/CheckoutForm'
import { useCart } from '@/hooks/useCart'
import { useMe } from '@/hooks/useMe'
import { useProfile } from '@/hooks/useProfile'
import { usePlaceOrderMutation } from '@/state/internal/purchasesApi'
import { CartGroup } from '@/types/pages/Cart'
import {
	CheckoutFormValues,
	PlaceOrderResult,
} from '@/types/pages/Checkout'
import type { Address } from '@/types/pages/Profile'
import {
	clearCheckoutSelectedIds,
	loadCheckoutSelectedIds,
} from '@/utils/checkout'
import { CircularProgress } from '@mui/material'
import { CheckCircle } from 'lucide-react'
import Image from 'next/image'
import { getProductImageSrc } from '@/utils/productImage'
import Link from '@/components/LocalizedLink'
import { useLocalePath } from '@/hooks/useLocalePath'
import { redirect } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'

const SHIPPING_FEE = 50

const formatPrice = (amount: number, currency: string) =>
	`${currency}${amount.toLocaleString('en-PH')}`

const getDefaultAddress = (addresses: Address[]) =>
	addresses.find((address) => address.isDefault) ?? addresses[0]

const paymentMethodLabel = (value: string) =>
	PAYMENT_METHOD_OPTIONS.find((method) => method.value === value)?.label ??
	value

type CheckoutSnapshot = {
	groups: CartGroup[]
	address: Address | null
	paymentMethod: string
}

const CheckoutSuccess = ({
	order,
	snapshot,
}: {
	order: PlaceOrderResult
	snapshot: CheckoutSnapshot | null
}) => {
	const currency = order.currency
	const groups = snapshot?.groups ?? []
	const address = snapshot?.address ?? null
	const paymentLabel = paymentMethodLabel(
		snapshot?.paymentMethod ?? order.paymentMethod,
	)

	return (
		<div className="flex flex-col gap-4">
			<Header name="Order confirmed" />

			<section className="rounded-sm border border-green-200 bg-green-50 p-8 text-center">
				<CheckCircle className="mx-auto h-10 w-10 text-green-700" />
				<p className="mt-3 text-base font-medium text-green-800">
					Order placed successfully!
				</p>
				<p className="mt-2 text-sm text-green-700">
					Thank you for your purchase. You will receive a confirmation
					soon.
				</p>
				<p className="mt-3 text-xs text-green-800">
					Order ID:{' '}
					<span className="font-medium">{order.orderId}</span>
				</p>
			</section>

			<div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
				<div className="flex flex-col gap-4">
					<SectionCard title="Items">
						<div className="flex flex-col gap-4">
							{groups.length > 0
								? groups.map((group) => (
										<div
											key={group.shop.name}
											className="flex flex-col gap-3"
										>
											<p className="text-xs font-medium uppercase tracking-wide text-gray-500">
												{group.shop.name}
											</p>
											{group.items.map((item) => (
												<div
													key={item.id}
													className="flex gap-3"
												>
													<div className="relative h-14 w-14 shrink-0 overflow-hidden border border-[#ebebeb] bg-white">
														<Image
															src={getProductImageSrc(item.image)}
															alt={item.title}
															fill
															className="object-cover"
															sizes="56px"
														/>
													</div>
													<div className="flex min-w-0 flex-1 flex-col gap-1">
														<p className="line-clamp-2 text-sm text-gray-900">
															{item.title}
														</p>
														<p className="text-xs text-gray-500">
															x{item.quantity}
														</p>
														<p className="text-primary text-sm font-medium">
															{formatPrice(
																item.unitPrice *
																	item.quantity,
																item.currency,
															)}
														</p>
													</div>
												</div>
											))}
										</div>
									))
								: order.items.map((item) => (
										<div
											key={item.purchaseId}
											className="flex justify-between gap-3 text-sm"
										>
											<div className="min-w-0">
												<p className="text-gray-900">
													{item.productName}
												</p>
												<p className="text-xs text-gray-500">
													x{item.quantity}
												</p>
											</div>
											<p className="text-primary shrink-0 font-medium">
												{formatPrice(
													item.totalAmount,
													currency,
												)}
											</p>
										</div>
									))}
						</div>
					</SectionCard>

					<SectionCard title="Shipping Details">
						{address ? (
							<div className="flex flex-col gap-1">
								<p className="text-sm font-medium text-gray-900">
									{address.label}
								</p>
								<p className="text-sm text-gray-800">
									{address.name}
									{address.contactNumber
										? ` · ${address.contactNumber}`
										: ''}
								</p>
								<AddressLine address={address} />
							</div>
						) : (
							<p className="text-sm text-gray-600">
								Your order is on its way to the selected
								address.
							</p>
						)}
					</SectionCard>

					<SectionCard title="Payment Details">
						<p className="text-sm text-gray-800">{paymentLabel}</p>
					</SectionCard>
				</div>

				<aside className="flex h-fit flex-col gap-4 lg:sticky lg:top-4">
					<SectionCard title="Order Details">
						<div className="text-sm">
							<div className="flex justify-between text-gray-600">
								<span>
									Subtotal ({order.itemCount}{' '}
									{order.itemCount === 1 ? 'item' : 'items'})
								</span>
								<span>
									{formatPrice(order.subtotal, currency)}
								</span>
							</div>
							<div className="mt-2 flex justify-between text-gray-600">
								<span>Shipping</span>
								<span>
									{formatPrice(order.shippingFee, currency)}
								</span>
							</div>
							<div className="mt-3 flex justify-between border-t border-[#ebebeb] pt-3 text-base font-semibold text-gray-900">
								<span>Total</span>
								<span className="text-primary">
									{formatPrice(order.total, currency)}
								</span>
							</div>
						</div>
					</SectionCard>

					<Link
						href="/history"
						className="flex h-[50px] items-center justify-center rounded bg-blue-500 px-4 py-2 text-center text-white hover:bg-blue-700"
					>
						View purchases
					</Link>
					<Link
						href="/marketplace"
						className="flex h-[50px] items-center justify-center rounded border border-gray-300 bg-white px-4 py-2 text-center text-sm font-medium text-gray-800 hover:bg-gray-50"
					>
						Continue shopping
					</Link>
				</aside>
			</div>
		</div>
	)
}

const SectionCard = ({
	title,
	action,
	children,
}: {
	title: string
	action?: React.ReactNode
	children: React.ReactNode
}) => (
	<section className="rounded-sm border border-[#ebebeb] bg-white shadow-sm">
		<div className="flex items-start justify-between gap-3 border-b border-[#ebebeb] bg-[#f5f5f5] px-4 py-3">
			<h2 className="text-sm font-semibold text-gray-800">{title}</h2>
			{action}
		</div>
		<div className="p-4">{children}</div>
	</section>
)

const Checkout = () => {
	const { href } = useLocalePath()
	const { cartGroups, isLoading, isError } = useCart()
	const { me, isLoading: isMeLoading } = useMe()
	const userId = me?.data.userId
	const { profile, isLoading: isProfileLoading } = useProfile(userId ?? '')

	const [placeOrderError, setPlaceOrderError] = useState<string | null>(null)
	const [selectedIds, setSelectedIds] = useState<string[] | null>(null)
	const [selectedAddressId, setSelectedAddressId] = useState<string | null>(
		null,
	)
	const [isManageAddressesOpen, setIsManageAddressesOpen] = useState(false)
	const [placeOrder, placeOrderState] = usePlaceOrderMutation()
	const checkoutSnapshotRef = useRef<CheckoutSnapshot | null>(null)

	const form = useForm<CheckoutFormValues>({
		defaultValues: {
			paymentMethod: 'cod',
		},
	})

	const { watch, register, handleSubmit } = form
	const selectedPayment = watch('paymentMethod')
	const paymentError = form.formState.errors.paymentMethod?.message
	const addresses = profile?.addresses ?? []
	const hasAddresses = addresses.length > 0
	const canPlaceOrder =
		hasAddresses && Boolean(selectedAddressId) && !placeOrderState.isLoading

	useEffect(() => {
		setSelectedIds(loadCheckoutSelectedIds())
	}, [])

	useEffect(() => {
		if (!profile) return

		const nextAddresses = profile.addresses ?? []
		setSelectedAddressId((current) => {
			if (current && nextAddresses.some((a) => a.addressId === current)) {
				return current
			}
			return getDefaultAddress(nextAddresses)?.addressId ?? null
		})
	}, [profile])

	const selectedGroups = useMemo(() => {
		if (!selectedIds) return []

		const idSet = new Set(selectedIds)
		return cartGroups
			.map((group) => ({
				...group,
				items: group.items.filter((item) => idSet.has(item.id)),
			}))
			.filter((group) => group.items.length > 0)
	}, [cartGroups, selectedIds])

	const selectedItems = useMemo(
		() => selectedGroups.flatMap((group) => group.items),
		[selectedGroups],
	)

	const subtotal = useMemo(
		() =>
			selectedItems.reduce(
				(sum, item) => sum + item.unitPrice * item.quantity,
				0,
			),
		[selectedItems],
	)

	const currency = selectedItems[0]?.currency ?? '₱'
	const total = subtotal + (selectedItems.length > 0 ? SHIPPING_FEE : 0)
	const itemCount = selectedItems.reduce((sum, item) => sum + item.quantity, 0)

	const handleSelectAddress = (address: Address) => {
		setSelectedAddressId(address.addressId)
	}

	const onSubmit = async (data: CheckoutFormValues) => {
		if (!canPlaceOrder || !selectedAddressId || !selectedIds?.length) {
			return
		}

		setPlaceOrderError(null)

		checkoutSnapshotRef.current = {
			groups: selectedGroups,
			address:
				addresses.find((address) => address.addressId === selectedAddressId) ??
				null,
			paymentMethod: data.paymentMethod,
		}

		try {
			await placeOrder({
				cartItemIds: selectedIds,
				addressId: selectedAddressId,
				paymentMethod: data.paymentMethod,
			}).unwrap()

			clearCheckoutSelectedIds()
		} catch (error) {
			checkoutSnapshotRef.current = null
			const message =
				error &&
				typeof error === 'object' &&
				'data' in error &&
				error.data &&
				typeof error.data === 'object' &&
				'message' in error.data &&
				typeof error.data.message === 'string'
					? error.data.message
					: 'Failed to place order. Please try again.'
			setPlaceOrderError(message)
		}
	}

	if (placeOrderState.isSuccess && placeOrderState.data) {
		return (
			<CheckoutSuccess
				order={placeOrderState.data}
				snapshot={checkoutSnapshotRef.current}
			/>
		)
	}

	if (isLoading || isMeLoading || isProfileLoading || selectedIds === null) {
		return (
			<div className="flex flex-col gap-4">
				<Header name="Checkout" />
				<div className="flex min-h-[240px] items-center justify-center rounded-sm border border-[#ebebeb] bg-white">
					<CircularProgress />
				</div>
			</div>
		)
	}

	if (isError) {
		return (
			<div className="flex flex-col gap-4">
				<Header name="Checkout" />
				<div className="rounded-sm border border-red-200 bg-red-50 p-6 text-sm text-red-800">
					We couldn&apos;t load checkout details. Please try again.
				</div>
			</div>
		)
	}

	if (selectedItems.length === 0) {
		redirect(href('/cart'))
	}

	return (
		<div className="flex flex-col gap-4">
			<Header name="Checkout" />

			<form
				className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]"
				onSubmit={handleSubmit(onSubmit)}
			>
				<aside className="flex h-fit flex-col gap-4 lg:sticky lg:top-4">
					<SectionCard title="Order Details">
						<div className="flex flex-col gap-4">
							{selectedGroups.map((group) => (
								<div key={group.shop.name} className="flex flex-col gap-3">
									<p className="text-xs font-medium uppercase tracking-wide text-gray-500">
										{group.shop.name}
									</p>

									{group.items.map((item) => (
										<div key={item.id} className="flex gap-3">
											<div className="relative h-14 w-14 shrink-0 overflow-hidden border border-[#ebebeb] bg-white">
												<Image
													src={getProductImageSrc(item.image)}
													alt={item.title}
													fill
													className="object-cover"
													sizes="56px"
												/>
											</div>

											<div className="flex min-w-0 flex-1 flex-col gap-1">
												<p className="line-clamp-2 text-sm text-gray-900">
													{item.title}
												</p>
												<p className="text-xs text-gray-500">
													x{item.quantity}
												</p>
												<p className="text-primary text-sm font-medium">
													{formatPrice(
														item.unitPrice * item.quantity,
														item.currency,
													)}
												</p>
											</div>
										</div>
									))}
								</div>
							))}

							<div className="border-t border-[#ebebeb] pt-4 text-sm">
								<div className="flex justify-between text-gray-600">
									<span>
										Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})
									</span>
									<span>{formatPrice(subtotal, currency)}</span>
								</div>
								<div className="mt-2 flex justify-between text-gray-600">
									<span>Shipping</span>
									<span>{formatPrice(SHIPPING_FEE, currency)}</span>
								</div>
								<div className="mt-3 flex justify-between border-t border-[#ebebeb] pt-3 text-base font-semibold text-gray-900">
									<span>Total</span>
									<span className="text-primary">
										{formatPrice(total, currency)}
									</span>
								</div>
							</div>
						</div>
					</SectionCard>

					{placeOrderError ? (
						<p className="text-sm text-red-600">{placeOrderError}</p>
					) : null}

					<button
						type="submit"
						disabled={!canPlaceOrder}
						className="hidden h-[50px] w-[180px] rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300 lg:block"
					>
						{placeOrderState.isLoading ? 'Placing…' : 'Place Order'}
					</button>
				</aside>
				<div className="flex flex-col gap-4">
					<SectionCard
						title="Shipping Details"
						action={
							<button
								type="button"
								onClick={() => setIsManageAddressesOpen(true)}
								className="text-xs font-medium text-blue-600 hover:underline"
							>
								{hasAddresses ? 'Manage addresses' : 'Add address'}
							</button>
						}
					>
						{hasAddresses ? (
							<fieldset className="flex flex-col gap-3">
								<legend className="sr-only">Delivery address</legend>
								{addresses.map((address) => {
									const isSelected = selectedAddressId === address.addressId

									return (
										<label
											key={address.addressId}
											className={`flex cursor-pointer items-start gap-3 rounded-sm border p-3 transition-colors ${
												isSelected
													? 'border-blue-500 bg-blue-50'
													: 'border-[#ebebeb] hover:border-gray-300'
											}`}
										>
											<input
												type="radio"
												name="selectedAddress"
												value={address.addressId}
												checked={isSelected}
												onChange={() => handleSelectAddress(address)}
												className="accent-primary mt-1"
											/>
											<span className="flex min-w-0 flex-col gap-1">
												<span className="flex flex-wrap items-center gap-2">
													<span className="text-sm font-medium text-gray-900">
														{address.label}
													</span>
													{address.isDefault ? (
														<span className="rounded bg-orange-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-orange-700">
															Default
														</span>
													) : null}
												</span>
												<span className="text-sm text-gray-800">
													{address.name}
													{address.contactNumber
														? ` · ${address.contactNumber}`
														: ''}
												</span>
												<AddressLine address={address} />
											</span>
										</label>
									)
								})}
							</fieldset>
						) : (
							<div className="rounded-sm border border-dashed border-[#ebebeb] bg-gray-50 p-6 text-center">
								<p className="text-sm text-gray-600">
									Add a delivery address to continue checkout.
								</p>
								<button
									type="button"
									onClick={() => setIsManageAddressesOpen(true)}
									className="mt-3 inline-block text-sm font-medium text-blue-600 hover:underline"
								>
									Add an address
								</button>
							</div>
						)}
					</SectionCard>

					<SectionCard title="Payment Details">
						<fieldset className="flex flex-col gap-3">
							<legend className="sr-only">Payment method</legend>
							{PAYMENT_METHOD_OPTIONS.map((method) => (
								<label
									key={method.value}
									className={`flex cursor-pointer items-start gap-3 rounded-sm border p-3 transition-colors ${
										selectedPayment === method.value
											? 'border-blue-500 bg-blue-50'
											: 'border-[#ebebeb] hover:border-gray-300'
									}`}
								>
									<input
										type="radio"
										value={method.value}
										className="accent-primary mt-1"
										{...register('paymentMethod', {
											required: 'Select a payment method',
										})}
									/>
									<span className="flex flex-col gap-0.5">
										<span className="text-sm font-medium text-gray-900">
											{method.label}
										</span>
										<span className="text-xs text-gray-500">
											{method.description}
										</span>
									</span>
								</label>
							))}
							{paymentError ? (
								<p className="text-sm text-red-600">{paymentError}</p>
							) : null}
						</fieldset>
					</SectionCard>

					{placeOrderError ? (
						<p className="text-sm text-red-600 lg:hidden">{placeOrderError}</p>
					) : null}

					<button
						type="submit"
						disabled={!canPlaceOrder}
						className="h-[50px] w-[180px] rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300 lg:hidden"
					>
						{placeOrderState.isLoading ? 'Placing…' : 'Place Order'}
					</button>
				</div>
			</form>

			{userId ? (
				<ManageAddressesModal
					isOpen={isManageAddressesOpen}
					onClose={() => setIsManageAddressesOpen(false)}
					userId={userId}
					addresses={addresses}
					defaultRecipient={{
						name: profile?.name,
						contactNumber: profile?.contactNumber,
					}}
				/>
			) : null}
		</div>
	)
}

export default Checkout
