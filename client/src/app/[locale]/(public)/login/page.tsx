'use client'

import GoogleSignInButton from '@/components/auth/google-sign-in-button'
import PasswordInput from '@/components/auth/password-input'
import Link from '@/components/i18n/LocalizedLink'
import { buildLoginFormFields } from '@/constants/LoginForm'
import { validatePassword } from '@/constants/PasswordPolicy'
import { useLocalePath } from '@/hooks/useLocalePath'
import { api } from '@/state/api'
import {
	useNewPasswordMutation,
	useSignInMutation,
} from '@/state/internal/authApi'
import { useAppDispatch } from '@/state/redux'
import type { LoginFormValues } from '@/types/pages/User'
import { getApiErrorMessage, isNewPasswordChallenge } from '@/utils/apiError'
import { useSearchParams } from 'next/navigation'
import { Suspense, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'

const GOOGLE_ERROR_MESSAGE =
	'Google sign-in failed. Please try again or use your email and password.'

const INPUT_CLASS = 'form-control'

type NewPasswordFormValues = { password: string; confirmPassword: string }

function GoogleErrorNotice() {
	const searchParams = useSearchParams()
	if (searchParams.get('error') !== 'google_failed') return null

	return (
		<div
			role="alert"
			className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600"
		>
			{GOOGLE_ERROR_MESSAGE}
		</div>
	)
}

export default function LoginPage() {
	const { push } = useLocalePath()
	const dispatch = useAppDispatch()
	const [signIn, { isLoading: isSignInLoading }] = useSignInMutation()
	const [newPassword, { isLoading: isNewPasswordLoading }] =
		useNewPasswordMutation()
	const [error, setError] = useState<string | null>(null)
	const [isNewPasswordStep, setIsNewPasswordStep] = useState(false)

	const form = useForm<LoginFormValues>({
		defaultValues: { email: '', password: '' },
	})
	const {
		register,
		handleSubmit,
		getValues,
		formState: { errors },
	} = form

	const newPasswordForm = useForm<NewPasswordFormValues>({
		defaultValues: { password: '', confirmPassword: '' },
	})

	const fields = useMemo(() => buildLoginFormFields({ getValues }), [getValues])

	async function onSubmit(values: LoginFormValues) {
		setError(null)
		try {
			await signIn(values).unwrap()
			dispatch(api.util.resetApiState())
			push('/dashboard')
		} catch (err: unknown) {
			if (isNewPasswordChallenge(err)) {
				setIsNewPasswordStep(true)
				return
			}
			setError(
				getApiErrorMessage(err, 'Login failed. Please check your credentials.'),
			)
		}
	}

	async function onNewPasswordSubmit(values: NewPasswordFormValues) {
		setError(null)
		try {
			await newPassword({ password: values.password }).unwrap()
			dispatch(api.util.resetApiState())
			push('/dashboard')
		} catch (err: unknown) {
			setError(
				getApiErrorMessage(
					err,
					'Could not set your new password. Please try again.',
				),
			)
		}
	}

	return (
		<div className="flex w-full justify-center">
			<div className="w-full max-w-md rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
				{isNewPasswordStep ? (
					<>
						<div className="mb-6">
							<h1 className="text-2xl font-semibold text-gray-900">
								Set a new password
							</h1>
							<p className="text-sm text-gray-500">
								Your account needs a new password before you continue.
							</p>
						</div>

						<form
							onSubmit={newPasswordForm.handleSubmit(onNewPasswordSubmit)}
							className="flex flex-col gap-4"
							noValidate
						>
							<div className="flex flex-col gap-2">
								<label
									htmlFor="password"
									className="text-sm font-semibold text-gray-900"
								>
									New password
								</label>
								<PasswordInput
									id="password"
									autoComplete="new-password"
									aria-invalid={!!newPasswordForm.formState.errors.password}
									aria-describedby={
										newPasswordForm.formState.errors.password
											? 'password-error'
											: undefined
									}
									className={INPUT_CLASS}
									{...newPasswordForm.register('password', {
										required: 'Password is required',
										validate: validatePassword,
									})}
								/>
								{newPasswordForm.formState.errors.password ? (
									<p id="password-error" className="text-sm text-red-600">
										{newPasswordForm.formState.errors.password.message}
									</p>
								) : null}
							</div>

							<div className="flex flex-col gap-2">
								<label
									htmlFor="confirmPassword"
									className="text-sm font-semibold text-gray-900"
								>
									Confirm new password
								</label>
								<PasswordInput
									id="confirmPassword"
									autoComplete="new-password"
									aria-invalid={!!newPasswordForm.formState.errors.confirmPassword}
									aria-describedby={
										newPasswordForm.formState.errors.confirmPassword
											? 'confirmPassword-error'
											: undefined
									}
									className={INPUT_CLASS}
									{...newPasswordForm.register('confirmPassword', {
										required: 'Please confirm your password',
										validate: (value) =>
											value === newPasswordForm.getValues('password') ||
											'Passwords do not match',
									})}
								/>
								{newPasswordForm.formState.errors.confirmPassword ? (
									<p
										id="confirmPassword-error"
										className="text-sm text-red-600"
									>
										{newPasswordForm.formState.errors.confirmPassword.message}
									</p>
								) : null}
							</div>

							{error ? (
								<p role="alert" className="text-sm text-red-600">
									{error}
								</p>
							) : null}

							<button
								type="submit"
								disabled={isNewPasswordLoading}
								className={`h-10 w-full rounded-lg text-sm font-medium text-white transition ${
									isNewPasswordLoading
										? 'cursor-not-allowed bg-blue-300'
										: 'bg-blue-500 hover:bg-blue-600'
								}`}
							>
								Save and continue
							</button>
						</form>
					</>
				) : (
					<>
						<div className="mb-6">
							<h1 className="text-2xl font-semibold text-gray-900">Sign in</h1>
							<p className="text-sm text-gray-500">
								Use your account to continue.
							</p>
						</div>

						<Suspense fallback={null}>
							<GoogleErrorNotice />
						</Suspense>

						<form
							onSubmit={handleSubmit(onSubmit)}
							className="flex flex-col gap-4"
							noValidate
						>
							{fields.map((field) => {
								const fieldError = errors[field.name]?.message
								const isPassword = field.name === 'password'
								const hasFieldError = typeof fieldError === 'string'
								const errorId = `${field.name}-error`

								return (
									<div key={field.name} className="flex flex-col gap-2">
										<div className="flex items-center justify-between">
											<label
												htmlFor={field.name}
												className="text-sm font-semibold text-gray-900"
											>
												{field.label}
											</label>
											{isPassword ? (
												<Link
													href="/forgot-password"
													className="text-sm text-blue-600 hover:underline"
												>
													Forgot password?
												</Link>
											) : null}
										</div>
										{isPassword ? (
											<PasswordInput
												id={field.name}
												autoComplete={field.autoComplete}
												aria-invalid={hasFieldError}
												aria-describedby={hasFieldError ? errorId : undefined}
												{...register(field.name, field.rules)}
												className={INPUT_CLASS}
											/>
										) : (
											<input
												id={field.name}
												type={field.type}
												autoComplete={field.autoComplete}
												aria-invalid={hasFieldError}
												aria-describedby={hasFieldError ? errorId : undefined}
												{...register(field.name, field.rules)}
												className={INPUT_CLASS}
											/>
										)}
										{hasFieldError ? (
											<p id={errorId} className="text-sm text-red-600">
												{fieldError}
											</p>
										) : null}
									</div>
								)
							})}

							{error ? (
								<p role="alert" className="text-sm text-red-600">
									{error}
								</p>
							) : null}

							<button
								type="submit"
								disabled={isSignInLoading}
								className={`h-10 w-full rounded-lg text-sm font-medium text-white transition ${
									isSignInLoading
										? 'cursor-not-allowed bg-blue-300'
										: 'bg-blue-500 hover:bg-blue-600'
								}`}
							>
								Login
							</button>
						</form>

						<div className="my-5 flex items-center gap-3">
							<span className="h-px flex-1 bg-gray-200" />
							<span className="text-sm text-gray-600">or</span>
							<span className="h-px flex-1 bg-gray-200" />
						</div>

						<GoogleSignInButton />

						<p className="mt-6 text-center text-xs text-gray-500">
							Don’t have an account? Sign up{' '}
							<Link className="text-blue-600 hover:underline" href="/signup">
								here
							</Link>
						</p>
					</>
				)}
			</div>
		</div>
	)
}
