"use client";
import Cards from "@/components/products/Cards";
import Header from "@/components/layout/Header";
import Tabs from "@/components/ui/Tabs";
import { UserSetting } from "@/types/pages/User";
import { useState } from "react";
import { mockAccountSettings } from "../constants/User";
import { useGetProductsQuery } from "@/state/internal/productsApi";
import { CircularProgress, Rating } from "@mui/material";
import ProductsCatalog from "@/components/products/ProductsCatalog";
import { MapPin } from "lucide-react";
import Reviews from "@/components/products/Reviews";
import { useMe } from "@/hooks/useMe";
import ProfileBanner from "@/components/profile/ProfileBanner";

const Account = () => {
  const [userSettings, setUserSettings] =
    useState<UserSetting[]>(mockAccountSettings);

  const [searchTerm, setSearchTerm] = useState("");

  const {
    data: products,
    isLoading,
    isError,
  } = useGetProductsQuery(searchTerm);

  const { me, isLoading: isMeLoading } = useMe();
  const userId = me?.data.userId;

  const handleToggleChange = (index: number) => {
    const settingsCopy = [...userSettings];
    settingsCopy[index].value = !settingsCopy[index].value as boolean;
    setUserSettings(settingsCopy);
  };

  if (isError || !products) {
    return (
      <div className="text-center text-red-500 py-4">
        Failed to fetch products
      </div>
    );
  }

  return (
    <div className="w-full">
      <Header name="Account" />
      <div className="overflow-x-auto mt-5 shadow-md">
        <div className="min-w-full bg-white rounded-lg">
          <ProfileBanner />
        </div>
        <Tabs
          tabs={[
            {
              label: "Listings",
              content: (
                <>
                  {isLoading ? (
                    <>
                      <CircularProgress />
                    </>
                  ) : (
                    <ProductsCatalog />
                  )}
                </>
              ),
            },
            {
              label: "Reviews",
              content: (
                <div className={`filter-panel mb-24`}>
                  {isMeLoading ? (
                    <CircularProgress />
                  ) : (
                    userId && <Reviews userId={userId} />
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>
    </div>
  );
};

export default Account;
