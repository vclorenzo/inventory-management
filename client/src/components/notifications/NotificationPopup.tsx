'use client'

import NotificationListItem, {
	getNotificationHref,
} from '@/components/notifications/NotificationListItem'
import { useLocalePath } from '@/hooks/useLocalePath'
import { useMarkNotificationReadMutation } from '@/state/internal/notificationsApi'
import { NotificationItem } from '@/types/pages/Notifications'
import { X } from 'lucide-react'
import { MouseEvent, useEffect } from 'react'

const POPUP_DURATION_MS = 5000

type NotificationPopupProps = {
	notification: NotificationItem | null
	onDismiss: () => void
}

function NotificationPopup({
	notification,
	onDismiss,
}: NotificationPopupProps) {
	const { push } = useLocalePath()
	const [markNotificationRead, { isError, isLoading, reset }] =
		useMarkNotificationReadMutation()

	useEffect(() => {
		reset()
	}, [notification?.notificationId, reset])

	useEffect(() => {
		if (!notification || isLoading || isError) return

		const timeout = window.setTimeout(() => {
			onDismiss()
		}, POPUP_DURATION_MS)

		return () => window.clearTimeout(timeout)
	}, [notification, isLoading, isError, onDismiss])

	if (!notification) return null

	const handleMarkReadAndNavigate = async () => {
		if (isLoading) return

		try {
			await markNotificationRead(notification.notificationId).unwrap()
			onDismiss()
			push(getNotificationHref(notification))
		} catch {
			// Failure is surfaced via mutation status (isError)
		}
	}

	const handleSelect = (event: MouseEvent<HTMLAnchorElement>) => {
		if (notification.readAt) {
			onDismiss()
			return
		}
		event.preventDefault()
		void handleMarkReadAndNavigate()
	}

	return (
		<div
			role="status"
			aria-live="polite"
			className="absolute right-0 top-full z-50 mt-3 w-80 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg"
		>
			<button
				type="button"
				aria-label="Dismiss notification"
				onClick={onDismiss}
				className="absolute right-2 top-2 rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
			>
				<X size={16} />
			</button>
			<NotificationListItem
				isPopup={true}
				notification={notification}
				variant="menu"
				onSelect={handleSelect}
			/>
			{isError ? (
				<div
					role="alert"
					className="flex items-center justify-between gap-2 border-t border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
				>
					<span>Failed to mark notification as read.</span>
					<button
						type="button"
						onClick={() => void handleMarkReadAndNavigate()}
						disabled={isLoading}
						className="shrink-0 font-semibold underline hover:text-red-900 disabled:opacity-50"
					>
						Retry
					</button>
				</div>
			) : null}
		</div>
	)
}

export default NotificationPopup
