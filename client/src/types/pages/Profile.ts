export type Address = {
  addressId: string;
  profileId: string;
  label: string;
  name: string;
  contactNumber?: string | null;
  streetName?: string | null;
  postalCode?: string | null;
  region?: string | null;
  province?: string | null;
  city?: string | null;
  barangay?: string | null;
  regionCode?: string | null;
  provinceCode?: string | null;
  cityCode?: string | null;
  barangayCode?: string | null;
  isDefault: boolean;
  created_at: string;
  updated_at: string;
};

export type AddressFormValues = {
  label: string;
  name: string;
  contactNumber: string;
  streetName: string;
  postalCode: string;
  region: string;
  province: string;
  city: string;
  barangay: string;
  isDefault: boolean;
};

export type Profile = {
  email: string;
  name: string | undefined;
  avatarUrl?: string | null;
  gender?: string | null;
  contactNumber?: string | null;
  birthday?: string | null;
  addresses?: Address[];
};

export type ProfileResponse = {
  message: string;
  updatedProfile: {
    email: string;
    name: string;
    updatedProfile: {
      profileId: string;
      userId: string;
      avatarUrl: string | null;
      gender: string | null;
      contactNumber: string | null;
      birthday: string | null;
      created_at: string;
      updated_at: string;
      addresses: Address[];
    };
  };
};

export type ProfileRequest = {
  name?: string;
  avatarUrl?: string | null;
  gender?: string;
  contactNumber?: string;
  birthday?: string;
};

export type ProfileImageUploadFile = {
  name: string;
  type: string;
  size: number;
};

export type ProfileImageUpload = {
  uploadUrl: string;
  publicUrl: string;
};

export type AddressRequest = {
  label: string;
  name: string;
  contactNumber?: string;
  streetName?: string;
  postalCode?: string;
  region?: string;
  province?: string | null;
  city?: string;
  barangay?: string;
  regionCode?: string;
  provinceCode?: string | null;
  cityCode?: string;
  barangayCode?: string;
  isDefault?: boolean;
};
