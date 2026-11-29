import { usePresignProductImagesMutation } from '@/state/internal/productsApi'
import { getMutationErrorMessage } from '@/utils/mutation'
import { useCallback, useRef, useState } from 'react'

function putFile(
	url: string,
	file: File,
	onProgress: (loaded: number) => void,
	signal: AbortSignal,
): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal.aborted) {
			reject(new Error(`Upload of ${file.name} was cancelled`))
			return
		}

		const request = new XMLHttpRequest()
		const handleAbort = () => request.abort()
		signal.addEventListener('abort', handleAbort, { once: true })

		request.open('PUT', url)
		request.setRequestHeader('Content-Type', file.type)

		request.upload.onprogress = (event) => {
			if (event.lengthComputable) onProgress(event.loaded)
		}
		request.onload = () => {
			if (request.status >= 200 && request.status < 300) {
				onProgress(file.size)
				resolve()
			} else {
				reject(new Error(`Failed to upload ${file.name}`))
			}
		}
		request.onerror = () => reject(new Error(`Failed to upload ${file.name}`))
		request.onabort = () =>
			reject(new Error(`Upload of ${file.name} was cancelled`))
		request.onloadend = () => {
			signal.removeEventListener('abort', handleAbort)
		}

		request.send(file)
	})
}

/**
 * Uploads images straight to S3 using presigned URLs and resolves to the
 * public URLs that should be saved on the product. `progress` is the overall
 * percentage (0-100) across all files while an upload is running.
 */
export function useProductImageUpload() {
	const [presignProductImages] = usePresignProductImagesMutation()
	const [isUploading, setIsUploading] = useState(false)
	const [progress, setProgress] = useState(0)
	const activeBatchRef = useRef(0)

	const uploadImages = useCallback(
		async (files: File[]): Promise<string[]> => {
			if (files.length === 0) return []

			const batchId = ++activeBatchRef.current
			let isBatchActive = true

			setProgress(0)
			setIsUploading(true)
			try {
				let uploads
				try {
					uploads = await presignProductImages(
						files.map((file) => ({
							name: file.name,
							type: file.type,
							size: file.size,
						})),
					).unwrap()
				} catch (error) {
					throw new Error(
						getMutationErrorMessage(error, 'Failed to prepare image upload'),
					)
				}

				if (uploads.length !== files.length) {
					throw new Error('Failed to prepare image upload')
				}

				const totalBytes = files.reduce((sum, file) => sum + file.size, 0)
				const loadedBytes = files.map(() => 0)
				const reportProgress = (index: number, loaded: number) => {
					if (
						!isBatchActive ||
						activeBatchRef.current !== batchId ||
						totalBytes <= 0
					) {
						return
					}
					loadedBytes[index] = loaded
					const loadedTotal = loadedBytes.reduce((sum, value) => sum + value, 0)
					setProgress(
						Math.min(100, Math.round((loadedTotal / totalBytes) * 100)),
					)
				}

				const controller = new AbortController()
				let firstError: unknown = null

				await Promise.allSettled(
					files.map((file, index) =>
						putFile(
							uploads[index].uploadUrl,
							file,
							(loaded) => reportProgress(index, loaded),
							controller.signal,
						).catch((error) => {
							if (firstError === null) {
								firstError = error
								controller.abort()
							}
							throw error
						}),
					),
				)

				if (firstError !== null) {
					throw firstError
				}

				return uploads.map((upload) => upload.publicUrl)
			} finally {
				isBatchActive = false
				if (activeBatchRef.current === batchId) {
					setIsUploading(false)
				}
			}
		},
		[presignProductImages],
	)

	return { uploadImages, isUploading, progress }
}
