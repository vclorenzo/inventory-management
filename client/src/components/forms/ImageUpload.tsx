import { ImagePlus, X } from 'lucide-react'
import {
	ChangeEvent,
	DragEvent,
	useEffect,
	useId,
	useMemo,
	useState,
} from 'react'

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

interface ImageUploadProps {
	value: File[]
	onChange: (files: File[]) => void
	/** Already-saved image URLs, shown before the newly selected files */
	existingUrls?: string[]
	onRemoveExisting?: (url: string) => void
	/** Maximum number of images, counting saved and newly selected ones */
	maxFiles?: number
	/** Maximum size of a single image, in megabytes */
	maxSizeMB?: number
	disabled?: boolean
	label?: string
	/** External error, e.g. from form validation */
	error?: string
	/** Overall upload progress (0-100). Pass null when nothing is uploading. */
	uploadProgress?: number | null
}

function getFileKey(file: File) {
	return `${file.name}-${file.size}-${file.lastModified}`
}

function ImageUpload({
	value,
	onChange,
	existingUrls = [],
	onRemoveExisting,
	maxFiles = 5,
	maxSizeMB = 5,
	disabled = false,
	label = 'Images',
	error,
	uploadProgress = null,
}: ImageUploadProps) {
	const inputId = useId()
	const [isDragging, setIsDragging] = useState(false)
	const [uploadError, setUploadError] = useState<string | null>(null)

	const previews = useMemo(
		() =>
			value.map((file) => ({
				key: getFileKey(file),
				name: file.name,
				url: URL.createObjectURL(file),
			})),
		[value],
	)

	useEffect(
		() => () => {
			previews.forEach((preview) => URL.revokeObjectURL(preview.url))
		},
		[previews],
	)

	const totalCount = existingUrls.length + value.length

	const addFiles = (incoming: File[]) => {
		if (disabled || incoming.length === 0) return

		const maxBytes = maxSizeMB * 1024 * 1024
		const existingKeys = new Set(value.map(getFileKey))
		const accepted: File[] = []
		const problems: string[] = []

		for (const file of incoming) {
			if (!ACCEPTED_TYPES.includes(file.type)) {
				problems.push(`${file.name} is not a JPG, PNG, or WebP image`)
			} else if (file.size === 0) {
				problems.push(`${file.name} is empty`)
			} else if (file.size > maxBytes) {
				problems.push(`${file.name} is larger than ${maxSizeMB} MB`)
			} else if (!existingKeys.has(getFileKey(file))) {
				existingKeys.add(getFileKey(file))
				accepted.push(file)
			}
		}

		const remainingSlots = maxFiles - totalCount
		if (accepted.length > remainingSlots) {
			problems.push(`You can upload up to ${maxFiles} images`)
		}

		setUploadError(problems.length > 0 ? problems.join('. ') : null)
		if (accepted.length > 0 && remainingSlots > 0) {
			onChange([...value, ...accepted.slice(0, remainingSlots)])
		}
	}

	const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
		addFiles(Array.from(event.target.files ?? []))
		// Allow re-selecting the same file after removing it
		event.target.value = ''
	}

	const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
		event.preventDefault()
		setIsDragging(false)
		addFiles(Array.from(event.dataTransfer.files))
	}

	const handleDragOver = (event: DragEvent<HTMLLabelElement>) => {
		event.preventDefault()
		if (!disabled) setIsDragging(true)
	}

	const handleRemove = (index: number) => {
		setUploadError(null)
		onChange(value.filter((_, fileIndex) => fileIndex !== index))
	}

	const items = [
		...existingUrls.map((url, index) => ({
			key: `existing-${url}`,
			name: `Saved image ${index + 1}`,
			url,
			onRemove: () => {
				setUploadError(null)
				onRemoveExisting?.(url)
			},
		})),
		...previews.map((preview, index) => ({
			key: preview.key,
			name: preview.name,
			url: preview.url,
			onRemove: () => handleRemove(index),
		})),
	]

	const isFull = totalCount >= maxFiles
	const message = error ?? uploadError

	return (
		<div className="w-full min-w-0 space-y-2">
			<div className="flex items-center justify-between gap-3">
				<label htmlFor={inputId} className="font-bold sm:min-w-[200px]">
					{label}
				</label>
				<span className="shrink-0 text-sm text-gray-500">
					{totalCount}/{maxFiles}
				</span>
			</div>

			<label
				htmlFor={inputId}
				onDragOver={handleDragOver}
				onDragLeave={() => setIsDragging(false)}
				onDrop={handleDrop}
				className={`flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-3 py-4 text-center text-sm transition-colors focus-within:border-blue-500 sm:px-4 sm:py-6 ${
					isDragging
						? 'border-blue-500 bg-blue-50'
						: 'border-gray-300 hover:bg-gray-50'
				} ${disabled || isFull ? 'cursor-not-allowed opacity-60' : ''}`}
			>
				<ImagePlus className="h-6 w-6 text-gray-500" />
				<span className="font-medium text-gray-700">
					{isFull ? (
						'Maximum images reached'
					) : (
						<>
							<span className="sm:hidden">Tap to upload</span>
							<span className="hidden sm:inline">
								Click to upload or drag and drop
							</span>
						</>
					)}
				</span>
				<span className="text-gray-500">
					JPG, PNG or WebP, up to {maxSizeMB} MB each
				</span>
				<input
					id={inputId}
					type="file"
					accept={ACCEPTED_TYPES.join(',')}
					multiple
					disabled={disabled || isFull}
					onChange={handleInputChange}
					className="sr-only"
				/>
			</label>

			{items.length > 0 ? (
				<ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
					{items.map((item) => (
						<li
							key={item.key}
							className="group relative aspect-square overflow-hidden rounded-lg border border-gray-200"
						>
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img
								src={item.url}
								alt={item.name}
								className="h-full w-full object-cover"
							/>
							<button
								type="button"
								onClick={item.onRemove}
								disabled={disabled}
								aria-label={`Remove ${item.name}`}
								className="absolute right-1 top-1 rounded-full bg-gray-900/70 p-1 text-white hover:bg-gray-900"
							>
								<X className="h-4 w-4" />
							</button>
						</li>
					))}
				</ul>
			) : null}

			{uploadProgress !== null ? (
				<div className="space-y-1">
					<div className="flex items-center justify-between text-sm text-gray-600">
						<span>Uploading images…</span>
						<span>{uploadProgress}%</span>
					</div>
					<div
						role="progressbar"
						aria-label="Image upload progress"
						aria-valuemin={0}
						aria-valuemax={100}
						aria-valuenow={uploadProgress}
						className="h-2 w-full overflow-hidden rounded-full bg-gray-200"
					>
						<div
							className="h-full rounded-full bg-blue-500 transition-[width] duration-200"
							style={{ width: `${uploadProgress}%` }}
						/>
					</div>
				</div>
			) : null}

			{message ? (
				<div role="alert" className="break-words text-sm text-red-600">
					{message}
				</div>
			) : null}
		</div>
	)
}

export default ImageUpload
