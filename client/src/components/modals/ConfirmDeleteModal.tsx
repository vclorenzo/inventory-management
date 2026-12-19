'use client'

import { X } from 'lucide-react'
import { useEffect } from 'react'

type ConfirmDeleteModalProps = {
	isOpen: boolean
	title?: string
	message: string
	confirmLabel?: string
	isDeleting?: boolean
	error?: string | null
	onClose: () => void
	onConfirm: () => void | Promise<void>
}

function ConfirmDeleteModal({
	isOpen,
	title = 'Confirm Delete',
	message,
	confirmLabel = 'Delete',
	isDeleting = false,
	error = null,
	onClose,
	onConfirm,
}: ConfirmDeleteModalProps) {
	useEffect(() => {
		if (!isOpen) return
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape' && !isDeleting) {
				onClose()
			}
		}
		window.addEventListener('keydown', handleKeyDown)
		return () => window.removeEventListener('keydown', handleKeyDown)
	}, [isOpen, isDeleting, onClose])

	if (!isOpen) return null

	return (
		<div
			className="modal-backdrop"
			role="presentation"
			onClick={() => {
				if (!isDeleting) onClose()
			}}
		>
			<div
				className="modal-surface w-full max-w-md p-6"
				role="dialog"
				aria-modal="true"
				aria-labelledby="confirm-delete-title"
				onClick={(event) => event.stopPropagation()}
			>
				<div className="mb-3 flex items-center justify-between gap-4">
					<h2
						id="confirm-delete-title"
						className="text-lg font-semibold text-gray-900"
					>
						{title}
					</h2>
					<button
						type="button"
						onClick={onClose}
						disabled={isDeleting}
						className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
						aria-label="Close"
					>
						<X className="h-5 w-5" />
					</button>
				</div>

				<p className="text-sm text-gray-600">{message}</p>

				{error ? (
					<div
						role="alert"
						className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
					>
						{error}
					</div>
				) : null}

				<div className="modal-actions mt-6">
					<button
						type="button"
						onClick={onClose}
						disabled={isDeleting}
						className="modal-btn-secondary"
					>
						Cancel
					</button>
					<button
						type="button"
						onClick={() => void onConfirm()}
						disabled={isDeleting}
						className="modal-btn-danger"
					>
						{isDeleting ? 'Deleting...' : confirmLabel}
					</button>
				</div>
			</div>
		</div>
	)
}

export default ConfirmDeleteModal
