import { api } from "@/state/api";
import { Barangay, City, Province, Region } from "@/types/pages/Psgc";

type PsgcResponse<T> = { data: T[] };

const unwrap = <T>(response: PsgcResponse<T>) => response.data;

export const psgcApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getRegions: builder.query<Region[], void>({
      query: () => ({ url: "/psgc/regions", method: "GET" }),
      transformResponse: unwrap<Region>,
      keepUnusedDataFor: 60 * 60,
    }),
    getProvinces: builder.query<Province[], string>({
      query: (regionCode) => ({
        url: `/psgc/regions/${regionCode}/provinces`,
        method: "GET",
      }),
      transformResponse: unwrap<Province>,
      keepUnusedDataFor: 60 * 60,
    }),
    getCitiesByRegion: builder.query<City[], string>({
      query: (regionCode) => ({
        url: `/psgc/regions/${regionCode}/cities`,
        method: "GET",
      }),
      transformResponse: unwrap<City>,
      keepUnusedDataFor: 60 * 60,
    }),
    getCities: builder.query<City[], string>({
      query: (provinceCode) => ({
        url: `/psgc/provinces/${provinceCode}/cities`,
        method: "GET",
      }),
      transformResponse: unwrap<City>,
      keepUnusedDataFor: 60 * 60,
    }),
    getBarangays: builder.query<Barangay[], string>({
      query: (cityCode) => ({
        url: `/psgc/cities/${cityCode}/barangays`,
        method: "GET",
      }),
      transformResponse: unwrap<Barangay>,
      keepUnusedDataFor: 60 * 60,
    }),
  }),
});

export const {
  useGetRegionsQuery,
  useGetProvincesQuery,
  useGetCitiesByRegionQuery,
  useGetCitiesQuery,
  useGetBarangaysQuery,
} = psgcApi;
