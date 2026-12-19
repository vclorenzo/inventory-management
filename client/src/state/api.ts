import {
  DashboardMetrics,
  ExpenseByCategorySummary,
} from "@/types/pages/DashboardMetrics";
import { NewProduct, Product } from "@/types/pages/Products";
import { User } from "@/types/pages/User";
import {
  BaseQueryFn,
  createApi,
  FetchArgs,
  fetchBaseQuery,
  FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";

const rawBaseQuery = fetchBaseQuery({
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL,
  credentials: "include",
});

const baseQueryWithAuth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, apiArg, extraOptions) => {
  const result = await rawBaseQuery(args, apiArg, extraOptions);

  if (result.error?.status === 401) {
    const url = typeof args === "string" ? args : args.url;
    if (!url.startsWith("/auth/")) {
      apiArg.dispatch(api.util.invalidateTags(["Auth"]));
    }
  }

  return result;
};

export const api = createApi({
  baseQuery: baseQueryWithAuth,
  reducerPath: "api",
  tagTypes: [
    "DashboardMetrics",
    "Products",
    "Users",
    "Expenses",
    "Auth",
    "Profile",
    "Reviews",
    "Cart",
    "Bids",
    "Purchases",
    "Auctions",
    "Bookmarks",
    "Notifications",
  ],
  endpoints: () => ({}),
});
