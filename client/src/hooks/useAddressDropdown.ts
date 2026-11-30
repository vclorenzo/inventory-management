import {
	useGetRegionsQuery,
	useGetProvincesQuery,
	useGetCitiesByRegionQuery,
	useGetCitiesQuery,
	useGetBarangaysQuery,
} from '@/state/external/psgcApi';

type Params = {
	regionCode?: string;
	provinceCode?: string;
	cityCode?: string;
};

export function useAdressDropdowns({
	regionCode,
	provinceCode,
	cityCode,
}: Params) {
	const regions = useGetRegionsQuery();

	const provinces = useGetProvincesQuery(regionCode!, {
		skip: !regionCode,
	});

	// Regions such as NCR have no provinces; their cities hang off the region.
	// Only trust a settled, successful lookup for the *current* region:
	// `currentData` is undefined while pending, after an error, or when the
	// only data on hand belongs to a previous region.
	const isProvinceOptional =
		Boolean(regionCode) &&
		!provinces.isError &&
		!provinces.isFetching &&
		provinces.currentData?.length === 0;

	const provinceCities = useGetCitiesQuery(provinceCode!, {
		skip: !provinceCode || isProvinceOptional,
	});
	const regionCities = useGetCitiesByRegionQuery(regionCode!, {
		skip: !regionCode || !isProvinceOptional,
	});
	const cities = isProvinceOptional ? regionCities : provinceCities;

	const barangays = useGetBarangaysQuery(cityCode!, {
		skip: !cityCode,
	});

	return {
		regions,
		provinces,
		cities,
		barangays,
		isProvinceOptional,
		isLoading:
			regions.isLoading ||
			provinces.isLoading ||
			cities.isLoading ||
			barangays.isLoading,
		error:
			regions.isError ||
			provinces.isError ||
			cities.isError ||
			barangays.isError,
	};
}
