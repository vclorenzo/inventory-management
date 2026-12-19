'use client'

import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR =
	'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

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
	const dialogRef = useRef<HTMLDivElement>(null)
	const cancelButtonRef = useRef<HTMLButtonElement>(null)
	const previousFocusRef = useRef<HTMLElement | null>(null)

	useEffect(() => {
		if (!isOpen) return

		previousFocusRef.current =
			document.activeElement instanceof HTMLElement
				? document.activeElement
				: null

		const focusTarget = cancelButtonRef.current ?? dialogRef.current
		focusTarget?.focus()

		return () => {
			const previous = previousFocusRef.current
			previousFocusRef.current = null

			if (previous && previous.isConnected) {
				previous.focus()
				return
			}

			const main = document.querySelector<HTMLElement>('main, [role="main"]')
			const fallback = main?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
			fallback?.focus()
		}
	}, [isOpen])

	useEffect(() => {
		if (!isOpen) return
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape' && !isDeleting) {
				onClose()
				return
			}

			if (event.key !== 'Tab') return

			const dialog = dialogRef.current
			if (!dialog) return

			const focusables = Array.from(
				dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
			)
			if (focusables.length === 0) {
				event.preventDefault()
				dialog.focus()
				return
			}

			const first = focusables[0]
			const last = focusables[focusables.length - 1]
			const active = document.activeElement

			if (event.shiftKey) {
				if (active === first || !dialog.contains(active)) {
					event.preventDefault()
					last.focus()
				}
			} else if (active === last || !dialog.contains(active)) {
				event.preventDefault()
				first.focus()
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
			onMouseDown={() => {
				if (!isDeleting) onClose()
			}}
		>
			<div
				ref={dialogRef}
				tabIndex={-1}
				className="modal-surface w-full max-w-md p-6"
				role="dialog"
				aria-modal="true"
				aria-labelledby="confirm-delete-title"
				onMouseDown={(event) => event.stopPropagation()}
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
						ref={cancelButtonRef}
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
