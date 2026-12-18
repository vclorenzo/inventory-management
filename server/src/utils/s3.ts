import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";
import { getS3Config } from "#config/env.ts";
import { AppError } from "#error/AppError.ts";

export const PRODUCT_IMAGE_MAX_FILES = 5;
export const PRODUCT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const UPLOAD_URL_EXPIRES_IN_SECONDS = 5 * 60;

export const PRODUCT_IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type ProductImageUploadRequest = {
  name: string;
  type: string;
  size: number;
};

export type ProductImageUpload = {
  uploadUrl: string;
  publicUrl: string;
};

let cachedClient: { client: S3Client; key: string } | null = null;

const getS3Client = () => {
  const config = getS3Config();
  const key = `${config.region}:${config.accessKeyId}`;
  if (!cachedClient || cachedClient.key !== key) {
    cachedClient = {
      key,
      client: new S3Client({
        region: config.region,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
          sessionToken: config.sessionToken,
        },
      }),
    };
  }
  return { client: cachedClient.client, config };
};

const productImagePrefix = (userId: string) => `products/${userId}/`;
const profileImagePrefix = (userId: string) => `profiles/${userId}/`;

/**
 * Validates the requested files and returns a presigned PUT URL for each one.
 * Content type and length are part of the signature, so S3 rejects uploads
 * that differ from what was validated here.
 */
export const createProductImageUploads = async (
  userId: string,
  files: ProductImageUploadRequest[],
): Promise<ProductImageUpload[]> => {
  if (files.length === 0) {
    throw new AppError("Choose at least one image to upload", 400);
  }
  if (files.length > PRODUCT_IMAGE_MAX_FILES) {
    throw new AppError(
      `You can upload up to ${PRODUCT_IMAGE_MAX_FILES} images`,
      400,
    );
  }

  for (const file of files) {
    if (!PRODUCT_IMAGE_TYPES[file.type]) {
      throw new AppError(`${file.name} is not a JPG, PNG, or WebP image`, 400);
    }
    if (file.size <= 0 || file.size > PRODUCT_IMAGE_MAX_BYTES) {
      throw new AppError(
        `${file.name} must be ${PRODUCT_IMAGE_MAX_BYTES / (1024 * 1024)} MB or smaller`,
        400,
      );
    }
  }

  const { client, config } = getS3Client();

  return Promise.all(
    files.map(async (file) => {
      const key = `${productImagePrefix(userId)}${randomUUID()}.${PRODUCT_IMAGE_TYPES[file.type]}`;
      const uploadUrl = await getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          ContentType: file.type,
          ContentLength: file.size,
        }),
        {
          expiresIn: UPLOAD_URL_EXPIRES_IN_SECONDS,
          // Keep content-length in the signature so the size is enforced, and
          // sign content-type so S3 rejects uploads with a different type.
          unhoistableHeaders: new Set(["content-length"]),
          signableHeaders: new Set(["content-type"]),
        },
      );
      return { uploadUrl, publicUrl: `${config.publicBaseUrl}/${key}` };
    }),
  );
};

/**
 * Ensures every URL points at an image this user uploaded to our bucket, so
 * a product can never reference arbitrary external URLs.
 */
export const assertOwnedProductImageUrls = (
  urls: unknown,
  userId: string,
): string[] => {
  if (!Array.isArray(urls)) {
    throw new AppError("Images must be a list of URLs", 400);
  }
  if (urls.length > PRODUCT_IMAGE_MAX_FILES) {
    throw new AppError(
      `A product can have up to ${PRODUCT_IMAGE_MAX_FILES} images`,
      400,
    );
  }

  // Nothing to verify, so don't require S3 settings for image-free saves.
  if (urls.length === 0) return [];

  const allowedPrefix = `${getS3Config().publicBaseUrl}/${productImagePrefix(userId)}`;
  const unique = new Set<string>();

  for (const url of urls) {
    if (
      typeof url !== "string" ||
      !url.startsWith(allowedPrefix) ||
      url.length === allowedPrefix.length ||
      url.slice(allowedPrefix.length).includes("/") ||
      url.includes("..")
    ) {
      throw new AppError("One or more image URLs are not valid", 400);
    }
    unique.add(url);
  }

  return [...unique];
};

/**
 * Validates a single profile image file and returns a presigned PUT URL.
 */
export const createProfileImageUpload = async (
  userId: string,
  file: ProductImageUploadRequest,
): Promise<ProductImageUpload> => {
  if (!PRODUCT_IMAGE_TYPES[file.type]) {
    throw new AppError(`${file.name} is not a JPG, PNG, or WebP image`, 400);
  }
  if (file.size <= 0 || file.size > PRODUCT_IMAGE_MAX_BYTES) {
    throw new AppError(
      `${file.name} must be ${PRODUCT_IMAGE_MAX_BYTES / (1024 * 1024)} MB or smaller`,
      400,
    );
  }

  const { client, config } = getS3Client();
  const key = `${profileImagePrefix(userId)}${randomUUID()}.${PRODUCT_IMAGE_TYPES[file.type]}`;
  const uploadUrl = await getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      ContentType: file.type,
      ContentLength: file.size,
    }),
    {
      expiresIn: UPLOAD_URL_EXPIRES_IN_SECONDS,
      unhoistableHeaders: new Set(["content-length"]),
      signableHeaders: new Set(["content-type"]),
    },
  );

  return { uploadUrl, publicUrl: `${config.publicBaseUrl}/${key}` };
};

/**
 * Ensures the avatar URL points at an image this user uploaded to our bucket,
 * or is null when clearing the profile image.
 */
export const assertOwnedProfileImageUrl = (
  url: unknown,
  userId: string,
): string | null => {
  if (url === null) return null;

  const allowedPrefix = `${getS3Config().publicBaseUrl}/${profileImagePrefix(userId)}`;
  if (
    typeof url !== "string" ||
    !url.startsWith(allowedPrefix) ||
    url.length === allowedPrefix.length ||
    url.slice(allowedPrefix.length).includes("/") ||
    url.includes("..")
  ) {
    throw new AppError("Profile image URL is not valid", 400);
  }

  return url;
};
