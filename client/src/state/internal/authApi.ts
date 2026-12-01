import {
  ChangePasswordRequest,
  ChangePasswordResponse,
  ConfirmForgotPasswordRequest,
  ConfirmSignUpRequest,
  ForgotPasswordRequest,
  MeResponse,
  MessageResponse,
  NewPasswordRequest,
  ResendSignUpRequest,
  SetInitialPasswordRequest,
  SignInRequest,
  SignInResponse,
  SignUpRequest,
  SignUpResponse,
} from "@/types/pages/Auth";
import { api } from "../api";

export const authApi = api.injectEndpoints({
  endpoints: (builder) => ({
    signUp: builder.mutation<SignUpResponse, SignUpRequest>({
      query: (body) => ({
        url: "/auth/sign-up",
        method: "POST",
        body,
      }),
    }),
    confirmSignUp: builder.mutation<MessageResponse, ConfirmSignUpRequest>({
      query: (body) => ({
        url: "/auth/confirm",
        method: "POST",
        body,
      }),
    }),
    resendSignUp: builder.mutation<MessageResponse, ResendSignUpRequest>({
      query: (body) => ({
        url: "/auth/resend-confirmation",
        method: "POST",
        body,
      }),
    }),
    signIn: builder.mutation<SignInResponse, SignInRequest>({
      query: (body) => ({
        url: "/auth/sign-in",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Auth"],
    }),
    newPassword: builder.mutation<SignInResponse, NewPasswordRequest>({
      query: (body) => ({
        url: "/auth/new-password",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Auth"],
    }),
    forgotPassword: builder.mutation<MessageResponse, ForgotPasswordRequest>({
      query: (body) => ({
        url: "/auth/forgot-password",
        method: "POST",
        body,
      }),
    }),
    confirmForgotPassword: builder.mutation<
      MessageResponse,
      ConfirmForgotPasswordRequest
    >({
      query: (body) => ({
        url: "/auth/confirm-forgot-password",
        method: "POST",
        body,
      }),
    }),
    signOut: builder.mutation<{ message: string }, void>({
      query: () => ({
        url: "/auth/sign-out",
        method: "POST",
      }),
      invalidatesTags: ["Auth"],
    }),
    me: builder.query<MeResponse, void>({
      query: () => "/auth/me",
      providesTags: ["Auth"],
    }),
    changePassword: builder.mutation<
      ChangePasswordResponse,
      ChangePasswordRequest
    >({
      query: (body) => ({
        url: "/auth/change-password",
        method: "PUT",
        body,
      }),
    }),
    setInitialPassword: builder.mutation<
      ChangePasswordResponse,
      SetInitialPasswordRequest
    >({
      query: (body) => ({
        url: "/auth/set-initial-password",
        method: "POST",
        body,
      }),
      // Refetch `me` so the page switches to the change-password form.
      invalidatesTags: ["Auth"],
    }),
  }),
});

export const {
  useMeQuery,
  useSignUpMutation,
  useConfirmSignUpMutation,
  useResendSignUpMutation,
  useSignInMutation,
  useNewPasswordMutation,
  useForgotPasswordMutation,
  useConfirmForgotPasswordMutation,
  useSignOutMutation,
  useChangePasswordMutation,
  useSetInitialPasswordMutation,
} = authApi;
