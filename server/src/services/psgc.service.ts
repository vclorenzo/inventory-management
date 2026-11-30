import logger from "#config/logger.ts";
import { AppError } from "#error/AppError.ts";

const PSGC_BASE_URL = "https://psgc.cloud/api/v2";
const REQUEST_TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 60 * 60 * 1000;
const PSGC_CODE_PATTERN = /^\d{10}$/;

export type PsgcItem = {
  code: string;
  name: string;
};

type CacheEntry = {
  expiresAt: number;
  data: PsgcItem[];
};

type PsgcListResponse = {
  data?: unknown;
};

const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<PsgcItem[]>>();

const assertValidCode = (code: string, label: string) => {
  if (!PSGC_CODE_PATTERN.test(code)) {
    throw new AppError(`Invalid ${label} code`, 400);
  }
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

/**
 * Strictly validates the upstream envelope and every item. Throws on
 * anything unexpected so the caller returns a 502 and nothing is cached;
 * `{ data: [] }` is a valid empty result (for example NCR has no provinces).
 */
const toPsgcItems = (payload: PsgcListResponse): PsgcItem[] => {
  if (!Array.isArray(payload?.data)) {
    throw new Error("PSGC response is missing a data array");
  }
  return payload.data.map((row: unknown) => {
    const item = row as { code?: unknown; name?: unknown } | null;
    if (
      typeof item !== "object" ||
      item === null ||
      !isNonEmptyString(item.code) ||
      !isNonEmptyString(item.name)
    ) {
      throw new Error("PSGC response contains an invalid location item");
    }
    return { code: item.code, name: item.name };
  });
};

const fetchList = async (path: string): Promise<PsgcItem[]> => {
  let response: Response;
  try {
    response = await fetch(`${PSGC_BASE_URL}${path}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    logger.error(`PSGC request failed for ${path}`, error);
    throw new AppError("Unable to reach the PSGC service", 502);
  }

  if (response.status === 404) {
    throw new AppError("Location not found", 404);
  }

  if (!response.ok) {
    logger.error(`PSGC responded ${response.status} for ${path}`);
    throw new AppError("PSGC service returned an unexpected response", 502);
  }

  try {
    return toPsgcItems((await response.json()) as PsgcListResponse);
  } catch (error) {
    logger.error(`PSGC returned an invalid payload for ${path}`, error);
    throw new AppError("PSGC service returned an invalid response", 502);
  }
};

const getCachedList = async (
  path: string,
  { sort }: { sort: boolean },
): Promise<PsgcItem[]> => {
  const cached = cache.get(path);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const pending = inFlight.get(path);
  if (pending) {
    return pending;
  }

  const request = fetchList(path)
    .then((items) => {
      const data = sort
        ? [...items].sort((a, b) => a.name.localeCompare(b.name))
        : items;
      cache.set(path, { data, expiresAt: Date.now() + CACHE_TTL_MS });
      return data;
    })
    .finally(() => {
      inFlight.delete(path);
    });

  inFlight.set(path, request);
  return request;
};

export const getRegions = () =>
  getCachedList("/regions", { sort: false });

export const getProvincesByRegion = (regionCode: string) => {
  assertValidCode(regionCode, "region");
  return getCachedList(`/regions/${regionCode}/provinces`, { sort: true });
};

/** For regions without provinces (e.g. NCR). */
export const getCitiesByRegion = (regionCode: string) => {
  assertValidCode(regionCode, "region");
  return getCachedList(`/regions/${regionCode}/cities-municipalities`, {
    sort: true,
  });
};

export const getCitiesByProvince = (provinceCode: string) => {
  assertValidCode(provinceCode, "province");
  return getCachedList(`/provinces/${provinceCode}/cities-municipalities`, {
    sort: true,
  });
};

export const getBarangaysByCity = (cityCode: string) => {
  assertValidCode(cityCode, "city");
  return getCachedList(`/cities-municipalities/${cityCode}/barangays`, {
    sort: true,
  });
};
