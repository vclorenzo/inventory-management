import { Rating } from '@mui/material'
import { Camera, MapPin, X } from 'lucide-react'
import { FormEvent, MouseEvent, useMemo, useState } from 'react'
import ImageUpload from '@/components/forms/ImageUpload'
import Link from '@/components/i18n/LocalizedLink'
import { useMe } from '@/hooks/useMe'
import { useProfile } from '@/hooks/useProfile'
import { useProfileImageUpload } from '@/hooks/useProfileImageUpload'
import { useReviews } from '@/hooks/useReviews'
import { useUser } from '@/hooks/useUser'
import { useUpdateProfileMutation } from '@/state/internal/profileApi'
import { getMutationErrorMessage } from '@/utils/mutation'

type Props = {
	userId?: string
}

/** Average = sum of star ratings / total ratings received. */
function averageRating(ratings: number[]): number | null {
	if (ratings.length === 0) return null
	const sum = ratings.reduce((total, value) => total + value, 0)
	return sum / ratings.length
}

const ProfileBanner = ({ userId }: Props) => {
	const { me } = useMe()
	const resolvedUserId = userId ?? me?.data.userId ?? ''
	const isOwnProfile = Boolean(
		resolvedUserId && (!userId || userId === me?.data.userId),
	)

	const { user, isLoading: isUserLoading } = useUser(userId ?? '')
	const { reviews, isLoading: isReviewsLoading } = useReviews(resolvedUserId)
	const { profile: userProfile, isLoading: isProfileLoading } =
		useProfile(resolvedUserId)

	const [updateProfile, { isLoading: isUpdatingProfile }] =
		useUpdateProfileMutation()
	const { uploadImage, isUploading, progress } = useProfileImageUpload()

	const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
	const [selectedFiles, setSelectedFiles] = useState<File[]>([])
	const [existingAvatarUrls, setExistingAvatarUrls] = useState<string[]>([])
	const [uploadError, setUploadError] = useState<string | null>(null)

	const profile = userId
		? {
				name: userProfile?.name ?? user?.name ?? '',
				email: userProfile?.email ?? user?.email ?? '',
			}
		: {
				name: userProfile?.name ?? me?.data.name ?? '',
				email: userProfile?.email ?? me?.data.email ?? '',
			}

	const { name, email } = profile
	const initials = (name || email || '?').trim().charAt(0).toUpperCase()
	const avatarUrl = userProfile?.avatarUrl ?? null

	const { average, count } = useMemo(() => {
		const ratings = reviews.map((review) => review.rating)
		return {
			average: averageRating(ratings),
			count: ratings.length,
		}
	}, [reviews])

	const city = useMemo(() => {
		const addresses = userProfile?.addresses ?? []
		const preferred =
			addresses.find((address) => address.isDefault) ?? addresses[0]
		return preferred?.city?.trim() || null
	}, [userProfile?.addresses])

	const openUploadModal = (event: MouseEvent<HTMLButtonElement>) => {
		event.preventDefault()
		event.stopPropagation()
		setSelectedFiles([])
		setExistingAvatarUrls(avatarUrl ? [avatarUrl] : [])
		setUploadError(null)
		setIsUploadModalOpen(true)
	}

	const closeUploadModal = () => {
		if (isUploading || isUpdatingProfile) return
		setIsUploadModalOpen(false)
		setSelectedFiles([])
		setUploadError(null)
	}

	const handleSaveAvatar = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault()
		if (!resolvedUserId) return

		setUploadError(null)
		try {
			let nextAvatarUrl: string | null = existingAvatarUrls[0] ?? null
			if (selectedFiles.length > 0) {
				nextAvatarUrl = await uploadImage(resolvedUserId, selectedFiles[0])
			}

			await updateProfile({
				userId: resolvedUserId,
				avatarUrl: nextAvatarUrl,
			}).unwrap()

			setIsUploadModalOpen(false)
			setSelectedFiles([])
		} catch (error) {
			setUploadError(
				error instanceof Error
					? error.message
					: getMutationErrorMessage(error, 'Failed to update profile image'),
			)
		}
	}

	if (
		(userId && isUserLoading) ||
		(resolvedUserId && (isReviewsLoading || isProfileLoading))
	) {
		return (
			<div className="flex flex-col justify-center rounded-xl bg-gray-50 p-4 ring-1 ring-gray-100">
				<p className="text-center text-sm text-gray-500">Loading profile...</p>
			</div>
		)
	}

	const displayAverage = average ?? 0
	const displayAverageLabel = average === null ? '—' : average.toFixed(1)
	const isSaving = isUploading || isUpdatingProfile

	const identity = (
		<article className="space-y-2">
			<div className="flex flex-col items-center justify-center gap-2">
				<div className="relative">
					{avatarUrl ? (
						// eslint-disable-next-line @next/next/no-img-element
						<img
							src={avatarUrl}
							alt={name || 'Profile image'}
							className="h-20 w-20 rounded-full object-cover ring-2 ring-white"
						/>
					) : (
						<div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-600 text-3xl font-semibold uppercase text-white">
							{initials}
						</div>
					)}
					{isOwnProfile ? (
						<button
							type="button"
							onClick={openUploadModal}
							aria-label="Update profile image"
							title="Update profile image"
							className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-white text-gray-700 shadow-md ring-1 ring-gray-200 transition-colors hover:bg-gray-100"
						>
							<Camera className="h-4 w-4" />
						</button>
					) : null}
				</div>
				<div className="flex items-center gap-2">
					<p className="text-xl font-semibold text-gray-900">
						{name || 'Unknown seller'}
					</p>
				</div>
			</div>
		</article>
	)

	return (
		<>
			<div className="flex flex-col justify-center rounded-xl bg-gray-50 p-4 ring-1 ring-gray-100">
				{resolvedUserId ? (
					<Link href={`/account/${resolvedUserId}`}>{identity}</Link>
				) : (
					identity
				)}
				<div className="mt-5 flex justify-center gap-5">
					<div className="flex items-center gap-2">
						<span className="text-gray-700">{displayAverageLabel}</span>
						<Rating
							value={displayAverage}
							precision={0.1}
							readOnly
							size="small"
						/>
						<span className="text-gray-500">({count})</span>
					</div>
					<div className="flex items-center gap-2">
						<MapPin className="h-4 w-4 text-gray-500" />
						<span>{city ?? '—'}</span>
					</div>
				</div>
			</div>

			{isUploadModalOpen ? (
				<div className="fixed inset-0 z-20 flex overflow-hidden bg-gray-600 bg-opacity-50 p-3 sm:p-6">
					<div className="m-auto max-h-full w-full max-w-xl overflow-y-auto overflow-x-hidden rounded-md border bg-white p-4 shadow-lg sm:p-5">
						<div className="mb-4 flex items-center justify-between">
							<h2 className="text-lg font-semibold text-gray-900">
								Update Profile Image
							</h2>
							<button
								type="button"
								onClick={closeUploadModal}
								disabled={isSaving}
								aria-label="Close modal"
								className="rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
							>
								<X className="h-5 w-5" />
							</button>
						</div>

						<form onSubmit={handleSaveAvatar} className="flex flex-col gap-4">
							<ImageUpload
								value={selectedFiles}
								onChange={setSelectedFiles}
								existingUrls={existingAvatarUrls}
								onRemoveExisting={() => setExistingAvatarUrls([])}
								maxFiles={1}
								maxSizeMB={5}
								label="Profile image"
								error={uploadError ?? undefined}
								uploadProgress={isUploading ? progress : null}
								disabled={isSaving}
							/>

							<div className="flex justify-end gap-2 pt-2">
								<button
									type="button"
									onClick={closeUploadModal}
									disabled={isSaving}
									className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
								>
									Cancel
								</button>
								<button
									type="submit"
									disabled={isSaving}
									className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
								>
									{isSaving ? 'Saving…' : 'Save'}
								</button>
							</div>
						</form>
					</div>
				</div>
			) : null}
		</>
	)
}

export default ProfileBanner
