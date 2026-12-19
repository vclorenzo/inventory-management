"use client";

import ReactHookForm from "@/components/forms/ReactHookForm";
import {
  buildAddressLocationFields,
  EMPTY_ADDRESS_FORM,
} from "@/constants/ProfileForm";
import { useAdressDropdowns } from "@/hooks/useAddressDropdown";
import { SelectOption } from "@/types/components/ReactHookForm";
import {
  Address,
  AddressFormValues,
  AddressRequest,
} from "@/types/pages/Profile";
import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";

type AddressModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (values: AddressRequest) => void | Promise<void>;
  isSubmitting?: boolean;
  initialValues?: Address | null;
  defaultRecipient?: {
    name?: string;
    contactNumber?: string | null;
  };
};

const findLabel = (options: SelectOption[], code?: string) =>
  options.find((option) => option.value === code)?.label;

const toFormValues = (
  address?: Address | null,
  defaultRecipient?: AddressModalProps["defaultRecipient"],
): AddressFormValues => {
  if (!address) {
    return {
      ...EMPTY_ADDRESS_FORM,
      name: defaultRecipient?.name ?? "",
      contactNumber: defaultRecipient?.contactNumber ?? "",
    };
  }
  return {
    label: address.label || "Home",
    name: address.name || defaultRecipient?.name || "",
    contactNumber:
      address.contactNumber ?? defaultRecipient?.contactNumber ?? "",
    streetName: address.streetName ?? "",
    postalCode: address.postalCode ?? "",
    region: address.regionCode ?? "",
    province: address.provinceCode ?? "",
    city: address.cityCode ?? "",
    barangay: address.barangayCode ?? "",
    isDefault: address.isDefault,
  };
};

const AddressModal = ({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  initialValues,
  defaultRecipient,
}: AddressModalProps) => {
  const [region, setRegion] = useState<string>();
  const [province, setProvince] = useState<string>();
  const [city, setCity] = useState<string>();

  const form = useForm<AddressFormValues>({
    defaultValues: EMPTY_ADDRESS_FORM,
  });
  const { register, reset, setValue, watch, handleSubmit } = form;

  const regionValue = watch("region");
  const provinceValue = watch("province");
  const cityValue = watch("city");
  const isDefault = watch("isDefault");

  const defaultName = defaultRecipient?.name;
  const defaultContactNumber = defaultRecipient?.contactNumber;

  useEffect(() => {
    if (!isOpen) return;
    const values = toFormValues(initialValues, {
      name: defaultName,
      contactNumber: defaultContactNumber,
    });
    reset(values);
    setRegion(values.region || undefined);
    setProvince(values.province || undefined);
    setCity(values.city || undefined);
  }, [
    isOpen,
    initialValues,
    defaultName,
    defaultContactNumber,
    reset,
  ]);

  const handleChangeRegion = useMemo(
    () => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = e.target.value || undefined;
      setRegion(value);
      setProvince(undefined);
      setCity(undefined);
      setValue("province", "");
      setValue("city", "");
      setValue("barangay", "");
    },
    [setValue],
  );

  const handleChangeProvince = useMemo(
    () => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = e.target.value || undefined;
      setProvince(value);
      setCity(undefined);
      setValue("city", "");
      setValue("barangay", "");
    },
    [setValue],
  );

  const handleChangeCity = useMemo(
    () => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = e.target.value || undefined;
      setCity(value);
      setValue("barangay", "");
    },
    [setValue],
  );

  const { regions, provinces, cities, barangays, isProvinceOptional } =
    useAdressDropdowns({
    regionCode: region,
    provinceCode: province,
    cityCode: city,
  });

  const regionOptions: SelectOption[] = useMemo(
    () => regions.data?.map((r) => ({ value: r.code, label: r.name })) ?? [],
    [regions.data],
  );
  const provinceOptions: SelectOption[] = useMemo(
    () => provinces.data?.map((p) => ({ value: p.code, label: p.name })) ?? [],
    [provinces.data],
  );
  const cityOptions: SelectOption[] = useMemo(
    () => cities.data?.map((c) => ({ value: c.code, label: c.name })) ?? [],
    [cities.data],
  );
  const barangayOptions: SelectOption[] = useMemo(
    () => barangays.data?.map((b) => ({ value: b.code, label: b.name })) ?? [],
    [barangays.data],
  );

  const locationFields = useMemo(
    () =>
      buildAddressLocationFields({
        regionOptions,
        provinceOptions,
        cityOptions,
        barangayOptions,
        isRegionSelected: Boolean(region),
        isProvinceSelected: Boolean(province),
        isCitySelected: Boolean(city),
        isProvinceOptional,
        regionValue,
        provinceValue,
        cityValue,
        handleChangeRegion,
        handleChangeProvince,
        handleChangeCity,
      }),
    [
      barangayOptions,
      city,
      cityOptions,
      cityValue,
      handleChangeCity,
      handleChangeProvince,
      handleChangeRegion,
      isProvinceOptional,
      province,
      provinceOptions,
      provinceValue,
      region,
      regionOptions,
      regionValue,
    ],
  );

  if (!isOpen) return null;

  const isEditing = Boolean(initialValues);

  return (
    <div className="modal-backdrop z-[60]">
      <div className="modal-surface max-h-[90vh] w-full max-w-md overflow-y-auto p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-800">
            {isEditing ? "Edit Address" : "New Address"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          className="flex flex-col gap-4"
          onSubmit={handleSubmit((values) =>
            onSubmit({
              label: values.label.trim(),
              name: values.name.trim(),
              contactNumber: values.contactNumber.trim() || undefined,
              streetName: values.streetName.trim(),
              postalCode: values.postalCode.trim() || undefined,
              region: findLabel(regionOptions, values.region),
              // null (not undefined) so editing into a province-free region
              // clears the stored province; JSON drops undefined fields.
              province: values.province
                ? findLabel(provinceOptions, values.province)
                : null,
              city: findLabel(cityOptions, values.city),
              barangay: findLabel(barangayOptions, values.barangay),
              regionCode: values.region || undefined,
              provinceCode: values.province || null,
              cityCode: values.city || undefined,
              barangayCode: values.barangay || undefined,
              isDefault: values.isDefault,
            }),
          )}
        >
          <div className="flex flex-col gap-3">
            <input
              type="text"
              placeholder="Full Name"
              className="form-control"
              {...register("name", {
                required: "Name is required",
                minLength: {
                  value: 2,
                  message: "Name must be at least 2 characters",
                },
              })}
            />
            {form.formState.errors.name ? (
              <p className="-mt-2 text-sm text-red-600">
                {form.formState.errors.name.message}
              </p>
            ) : null}

            <input
              type="text"
              placeholder="Contact Number (09XXXXXXXXX)"
              className="form-control"
              {...register("contactNumber", {
                pattern: {
                  value: /^$|^09\d{9}$/,
                  message: "Enter a valid Philippine mobile number",
                },
              })}
            />
            {form.formState.errors.contactNumber ? (
              <p className="-mt-2 text-sm text-red-600">
                {form.formState.errors.contactNumber.message}
              </p>
            ) : null}
          </div>

          <input
            type="text"
            placeholder="Postal Code"
            className="form-control"
            {...register("postalCode", {
              pattern: {
                value: /^$|^\d{4}$/,
                message: "Enter a valid 4-digit postal code",
              },
            })}
          />
          {form.formState.errors.postalCode ? (
            <p className="-mt-2 text-sm text-red-600">
              {form.formState.errors.postalCode.message}
            </p>
          ) : null}

          <textarea
            placeholder="Street Name, Building, House No."
            rows={3}
            className="form-control resize-none"
            {...register("streetName", {
              required: "Street name is required",
              minLength: {
                value: 3,
                message: "Please provide a complete street address",
              },
            })}
          />
          {form.formState.errors.streetName ? (
            <p className="-mt-2 text-sm text-red-600">
              {form.formState.errors.streetName.message}
            </p>
          ) : null}

          <ReactHookForm
            form={form}
            fields={locationFields}
            onSubmit={() => undefined}
            renderAs="div"
            showSubmit={false}
            className="flex flex-col gap-3"
          />

          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">Label As:</p>
            <input
              type="text"
              placeholder="Enter a label (e.g. Home, Work)"
              className="form-control"
              {...register("label", {
                required: "Label is required",
                minLength: { value: 1, message: "Label is required" },
              })}
            />
            {form.formState.errors.label ? (
              <p className="mt-1 text-sm text-red-600">
                {form.formState.errors.label.message}
              </p>
            ) : null}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-800">
            <input
              type="checkbox"
              className="h-4 w-4 accent-blue-600"
              checked={isDefault}
              onChange={(e) => setValue("isDefault", e.target.checked)}
            />
            Set as Default Address
          </label>

          <div className="mt-2 flex items-center justify-end gap-4">
            <button
              type="button"
              onClick={onClose}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`rounded px-5 py-2 text-sm font-medium text-white ${
                isSubmitting
                  ? "cursor-not-allowed bg-blue-300"
                  : "bg-blue-500 hover:bg-blue-700"
              }`}
            >
              Submit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddressModal;
