/** Shown whenever a product has no image uploaded to S3. */
export const NO_IMAGE_SRC = '/images/no-image-available.png'

/** The given image URL, or the "no image available" picture when missing. */
export function getProductImageSrc(src?: string | null) {
	return src && src.trim() ? src : NO_IMAGE_SRC
}

/**
 * Gallery images for a product: its uploaded images, or a single
 * "no image available" picture when it has none.
 */
export function getProductImages(images?: string[] | null): { src: string }[] {
	const uploaded = (images ?? []).filter((src) => src && src.trim())
	return uploaded.length > 0
		? uploaded.map((src) => ({ src }))
		: [{ src: NO_IMAGE_SRC }]
}
