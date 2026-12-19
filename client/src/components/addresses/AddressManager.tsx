'use client'

import AddressLine from '@/components/addresses/AddressLine'
import AddressModal from '@/components/modals/AddressModal'
import ConfirmDeleteModal from '@/components/modals/ConfirmDeleteModal'
import SectionCard from '@/components/ui/SectionCard'
import {
	useCreateAddressMutation,
	useDeleteAddressMutation,
	useUpdateAddressMutation,
} from '@/state/internal/profileApi'
import type { Address, AddressRequest } from '@/types/pages/Profile'
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'

type AddressManagerProps = {
	userId: string
	addresses: Address[]
	defaultRecipient?: {
		name?: string
		contactNumber?: string | null
	}
	title?: string
	description?: React.ReactNode
	className?: string
}

const AddressManager = ({
	userId,
	addresses,
	defaultRecipient,
	title = 'Addresses',
	description,
	className,
}: AddressManagerProps) => {
	const [createAddress, { isLoading: isCreateLoading }] =
		useCreateAddressMutation()
	const [updateAddress, { isLoading: isUpdateLoading }] =
		useUpdateAddressMutation()
	const [deleteAddress, { isLoading: isDeleteLoading }] =
		useDeleteAddressMutation()

	const [isAddressModalOpen, setIsAddressModalOpen] = useState(false)
	const [editingAddress, setEditingAddress] = useState<Address | null>(null)

	const isBusy = isCreateLoading || isUpdateLoading || isDeleteLoading

	const openCreateAddress = () => {
		setEditingAddress(null)
		setIsAddressModalOpen(true)
	}

	const openEditAddress = (address: Address) => {
		setEditingAddress(address)
		setIsAddressModalOpen(true)
	}

	const closeAddressModal = () => {
		setIsAddressModalOpen(false)
		setEditingAddress(null)
	}

	const handleAddressSubmit = async (payload: AddressRequest) => {
		if (editingAddress) {
			await updateAddress({
				userId,
				addressId: editingAddress.addressId,
				...payload,
			}).unwrap()
		} else {
			await createAddress({ userId, ...payload }).unwrap()
		}

		closeAddressModal()
	}

	const [deletingAddress, setDeletingAddress] = useState<Address | null>(null)
	const [deleteError, setDeleteError] = useState<string | null>(null)

	const handleConfirmDeleteAddress = async () => {
		if (!deletingAddress) return
		setDeleteError(null)
		try {
			await deleteAddress({
				userId,
				addressId: deletingAddress.addressId,
			}).unwrap()
			setDeletingAddress(null)
		} catch {
			setDeleteError('Could not delete this address. Please try again.')
		}
	}

	return (
		<>
			<SectionCard
				title={title}
				description={description}
				className={className}
				action={
					<button
						type="button"
						onClick={openCreateAddress}
						className="inline-flex items-center gap-1 rounded border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-gray-400"
					>
						<Plus className="h-3.5 w-3.5" />
						New Address
					</button>
				}
			>
				{addresses.length === 0 ? (
						<div className="flex flex-col items-center gap-3 py-8 text-center">
							<MapPin className="h-8 w-8 text-gray-300" />
							<p className="text-sm text-gray-500">No addresses saved yet.</p>
							<button
								type="button"
								onClick={openCreateAddress}
								className="text-sm text-orange-600 hover:underline"
							>
								Add your first address
							</button>
						</div>
					) : (
						<ul className="flex flex-col gap-3">
							{addresses.map((address) => (
								<li
									key={address.addressId}
									className="flex items-start justify-between gap-3 rounded border border-gray-200 p-3"
								>
									<div className="min-w-0">
										<div className="mb-1 flex flex-wrap items-center gap-2">
											<span className="text-sm font-semibold text-gray-900">
												{address.label}
											</span>
											{address.isDefault ? (
												<span className="rounded bg-orange-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-orange-700">
													Default
												</span>
											) : null}
										</div>
										<p className="text-sm text-gray-800">
											{address.name}
											{address.contactNumber
												? ` · ${address.contactNumber}`
												: ''}
										</p>
										<AddressLine address={address} />
									</div>
									<div className="flex shrink-0 items-center gap-1">
										<button
											type="button"
											onClick={() => openEditAddress(address)}
											className="rounded p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700"
											aria-label={`Edit ${address.label}`}
										>
											<Pencil className="h-4 w-4" />
										</button>
										<button
											type="button"
											onClick={() => {
												setDeleteError(null)
												setDeletingAddress(address)
											}}
											disabled={isBusy}
											className="rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
											aria-label={`Delete ${address.label}`}
										>
											<Trash2 className="h-4 w-4" />
										</button>
									</div>
								</li>
							))}
						</ul>
				)}
			</SectionCard>

			<AddressModal
				isOpen={isAddressModalOpen}
				onClose={closeAddressModal}
				onSubmit={handleAddressSubmit}
				isSubmitting={isBusy}
				initialValues={editingAddress}
				defaultRecipient={defaultRecipient}
			/>

			<ConfirmDeleteModal
				isOpen={deletingAddress !== null}
				title="Delete Address"
				message={`Are you sure you want to delete "${deletingAddress?.label ?? 'this address'}"? This action cannot be undone.`}
				isDeleting={isDeleteLoading}
				error={deleteError}
				onClose={() => {
					setDeletingAddress(null)
					setDeleteError(null)
				}}
				onConfirm={handleConfirmDeleteAddress}
			/>
		</>
	)
}

export default AddressManager
