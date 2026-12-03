"use client";

import { roleOptions } from "@/app/[locale]/(authenticated)/constants/User";
import ReactHookForm from "@/components/forms/ReactHookForm";
import { buildSignupFormFields } from "@/constants/SignupForm";
import { useLocalePath } from "@/hooks/useLocalePath";
import {
  useConfirmSignUpMutation,
  useResendSignUpMutation,
  useSignUpMutation,
} from "@/state/internal/authApi";
import { ReusableFieldConfig } from "@/types/components/ReactHookForm";
import { SignUpFormValues } from "@/types/pages/User";
import { getApiErrorMessage } from "@/utils/apiError";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";

type ConfirmFormValues = { code: string };

export default function SignupPage() {
  const { push } = useLocalePath();
  const [signUp, { isLoading: isSignUpLoading }] = useSignUpMutation();
  const [confirmSignUp, { isLoading: isConfirming }] =
    useConfirmSignUpMutation();
  const [resendSignUp, { isLoading: isResending }] = useResendSignUpMutation();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  // Cognito confirms by username; the email alias is inactive until then.
  const [pendingUsername, setPendingUsername] = useState<string | null>(null);

  const form = useForm<SignUpFormValues>({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "",
    },
  });

  const codeForm = useForm<ConfirmFormValues>({
    defaultValues: { code: "" },
  });

  const { getValues } = form;

  const onSubmit = async (values: SignUpFormValues) => {
    setError(null);
    setInfo(null);

    try {
      const { name, email, password, role } = values;
      if (role !== "user" && role !== "admin") {
        setError("Role is required");
        return;
      }
      const response = await signUp({
        name,
        email,
        password,
        role,
      }).unwrap();
      setPendingUsername(response.data.username);
      setPendingEmail(response.data.email);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, "Sign up failed. Please try again."));
    }
  };

  const onConfirm = async ({ code }: ConfirmFormValues) => {
    if (!pendingEmail || !pendingUsername) return;
    setError(null);
    setInfo(null);

    try {
      await confirmSignUp({
        email: pendingEmail,
        username: pendingUsername,
        code,
      }).unwrap();
      push("/login");
    } catch (err: unknown) {
      setError(
        getApiErrorMessage(
          err,
          "Could not confirm your email. Please try again.",
        ),
      );
    }
  };

  const onResend = async () => {
    if (!pendingEmail || !pendingUsername) return;
    setError(null);
    setInfo(null);

    try {
      await resendSignUp({
        email: pendingEmail,
        username: pendingUsername,
      }).unwrap();
      setInfo("A new confirmation code was sent.");
    } catch (err: unknown) {
      setError(
        getApiErrorMessage(
          err,
          "Could not resend the confirmation code. Please try again.",
        ),
      );
    }
  };

  const fields: ReusableFieldConfig<SignUpFormValues>[] = useMemo(
    () => buildSignupFormFields({ roleOptions, getValues }),
    [getValues],
  );

  return (
    <div className="w-full flex justify-center">
      <div className="w-full max-w-md bg-white border border-gray-100 shadow-sm rounded-xl p-6">
        {pendingEmail ? (
          <>
            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-gray-900">
                Confirm your email
              </h1>
              <p className="text-sm text-gray-500">
                We sent a 6-digit code to {pendingEmail}.
              </p>
            </div>
            <form
              onSubmit={codeForm.handleSubmit(onConfirm)}
              className="flex flex-col gap-3"
              noValidate
            >
              <label htmlFor="code" className="font-bold text-gray-800">
                Confirmation code
              </label>
              <input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                aria-invalid={!!codeForm.formState.errors.code}
                aria-describedby={
                  codeForm.formState.errors.code ? "code-error" : undefined
                }
                className="px-4 py-2 border rounded-lg text-gray-700 tracking-widest focus:outline-none focus:border-blue-500"
                {...codeForm.register("code", {
                  required: "Code is required",
                  pattern: {
                    value: /^\d{6}$/,
                    message: "Enter the 6-digit code",
                  },
                })}
              />
              {codeForm.formState.errors.code ? (
                <p id="code-error" className="text-sm text-red-600">
                  {codeForm.formState.errors.code.message}
                </p>
              ) : null}
              {error ? (
                <p role="alert" className="text-sm text-red-600">
                  {error}
                </p>
              ) : null}
              {info ? (
                <p role="status" className="text-sm text-green-700">
                  {info}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={isConfirming}
                className={`mt-2 px-4 py-2 rounded w-[150px] h-[50px] ${
                  isConfirming
                    ? "bg-blue-300 text-white cursor-not-allowed"
                    : "bg-blue-500 text-white hover:bg-blue-700"
                }`}
              >
                Confirm
              </button>
              <button
                type="button"
                disabled={isResending || isConfirming}
                onClick={() => void onResend()}
                className={`text-sm text-left ${
                  isResending || isConfirming
                    ? "text-gray-400 cursor-not-allowed"
                    : "text-blue-600 hover:underline"
                }`}
              >
                {isResending ? "Sending a new code…" : "Resend confirmation code"}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="mb-6">
              <h1 className="text-2xl font-semibold text-gray-900">Sign up</h1>
              <p className="text-sm text-gray-500">Register your new account.</p>
            </div>
            {error ? (
              <p role="alert" className="mb-4 text-sm text-red-600">
                {error}
              </p>
            ) : null}
            <ReactHookForm
              form={form}
              fields={fields}
              onSubmit={onSubmit}
              submitLabel="Register"
              isSubmitting={isSignUpLoading}
              link="/login"
              linkText="Already have an account? Sign in"
            />
          </>
        )}
      </div>
    </div>
  );
}
