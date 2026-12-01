export type PsgcItem = {
    code: string;
    name: string;
};
export declare const getRegions: () => Promise<PsgcItem[]>;
export declare const getProvincesByRegion: (regionCode: string) => Promise<PsgcItem[]>;
/** For regions without provinces (e.g. NCR). */
export declare const getCitiesByRegion: (regionCode: string) => Promise<PsgcItem[]>;
export declare const getCitiesByProvince: (provinceCode: string) => Promise<PsgcItem[]>;
export declare const getBarangaysByCity: (cityCode: string) => Promise<PsgcItem[]>;
