import type { UpdateProfileInput } from "#validations/profile.validations.ts";
export declare const getProfileById: (id: string) => Promise<{
    name: string;
    email: string;
    gender: string | null;
    contactNumber: string | null;
    birthday: Date | null;
    addresses: {
        addressId: string;
        profileId: string;
        label: string;
        name: string;
        contactNumber: string | null;
        streetName: string | null;
        postalCode: string | null;
        region: string | null;
        province: string | null;
        city: string | null;
        barangay: string | null;
        regionCode: string | null;
        provinceCode: string | null;
        cityCode: string | null;
        barangayCode: string | null;
        isDefault: boolean;
        created_at: Date;
        updated_at: Date;
    }[];
}>;
export declare const updateProfile: (id: string, data: UpdateProfileInput) => Promise<{
    email: string;
    name: string;
    updatedProfile: {
        addresses: {
            addressId: string;
            profileId: string;
            label: string;
            name: string;
            contactNumber: string | null;
            streetName: string | null;
            postalCode: string | null;
            region: string | null;
            province: string | null;
            city: string | null;
            barangay: string | null;
            regionCode: string | null;
            provinceCode: string | null;
            cityCode: string | null;
            barangayCode: string | null;
            isDefault: boolean;
            created_at: Date;
            updated_at: Date;
        }[];
    } & {
        profileId: string;
        userId: string;
        gender: string | null;
        contactNumber: string | null;
        birthday: Date | null;
        created_at: Date;
        updated_at: Date;
    };
}>;
