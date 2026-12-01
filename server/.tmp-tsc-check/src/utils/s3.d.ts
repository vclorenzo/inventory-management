export declare const PRODUCT_IMAGE_MAX_FILES = 5;
export declare const PRODUCT_IMAGE_MAX_BYTES: number;
export declare const PRODUCT_IMAGE_TYPES: Record<string, string>;
export type ProductImageUploadRequest = {
    name: string;
    type: string;
    size: number;
};
export type ProductImageUpload = {
    uploadUrl: string;
    publicUrl: string;
};
/**
 * Validates the requested files and returns a presigned PUT URL for each one.
 * Content type and length are part of the signature, so S3 rejects uploads
 * that differ from what was validated here.
 */
export declare const createProductImageUploads: (userId: string, files: ProductImageUploadRequest[]) => Promise<ProductImageUpload[]>;
/**
 * Ensures every URL points at an image this user uploaded to our bucket, so
 * a product can never reference arbitrary external URLs.
 */
export declare const assertOwnedProductImageUrls: (urls: unknown, userId: string) => string[];
