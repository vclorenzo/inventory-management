import { usePresignProfileImageMutation } from '@/state/internal/profileApi'
import { getMutationErrorMessage } from '@/utils/mutation'
import { useCallback, useRef, useState } from 'react'

const UPLOAD_TIMEOUT_MS = 60_000

function putFile(
	url: string,
	file: File,
	onProgress: (loaded: number) => void,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const request = new XMLHttpRequest()
		request.open('PUT', url)
		request.timeout = UPLOAD_TIMEOUT_MS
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
		request.ontimeout = () =>
			reject(new Error(`Upload of ${file.name} timed out`))

		request.send(file)
	})
}

/**
 * Uploads a single profile image straight to S3 using a presigned URL and
 * resolves to the public URL that should be saved on the user's profile.
 */
export function useProfileImageUpload() {
	const [presignProfileImage] = usePresignProfileImageMutation()
	const [isUploading, setIsUploading] = useState(false)
	const [progress, setProgress] = useState(0)
	const activeUploadRef = useRef(0)

	const uploadImage = useCallback(
		async (userId: string, file: File): Promise<string> => {
			const uploadId = ++activeUploadRef.current
			let isActive = true

			setProgress(0)
			setIsUploading(true)
			try {
				let upload
				try {
					upload = await presignProfileImage({
						userId,
						file: {
							name: file.name,
							type: file.type,
							size: file.size,
						},
					}).unwrap()
				} catch (error) {
					throw new Error(
						getMutationErrorMessage(error, 'Failed to prepare image upload'),
					)
				}

				await putFile(upload.uploadUrl, file, (loaded) => {
					if (!isActive || activeUploadRef.current !== uploadId || file.size <= 0) {
						return
					}
					setProgress(Math.min(100, Math.round((loaded / file.size) * 100)))
				})

				return upload.publicUrl
			} finally {
				isActive = false
				if (activeUploadRef.current === uploadId) {
					setIsUploading(false)
				}
			}
		},
		[presignProfileImage],
	)

	return { uploadImage, isUploading, progress }
}
