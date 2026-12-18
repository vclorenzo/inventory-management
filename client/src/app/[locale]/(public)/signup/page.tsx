'use client'

import { roleOptions } from '@/app/[locale]/(authenticated)/constants/User'
import PasswordInput from '@/components/auth/password-input'
import Link from '@/components/LocalizedLink'
import { buildSignupFormFields } from '@/constants/SignupForm'
import { useLocalePath } from '@/hooks/useLocalePath'
import {
	useConfirmSignUpMutation,
	useResendSignUpMutation,
	useSignUpMutation,
} from '@/state/internal/authApi'
import type { ReusableFieldConfig } from '@/types/components/ReactHookForm'
import type { SignUpFormValues } from '@/types/pages/User'
import { getApiErrorMessage } from '@/utils/apiError'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'

const INPUT_CLASS =
	'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none'

type ConfirmFormValues = { code: string }

export default function SignupPage() {
	const { push } = useLocalePath()
	const [signUp, { isLoading: isSignUpLoading }] = useSignUpMutation()
	const [confirmSignUp, { isLoading: isConfirming }] =
		useConfirmSignUpMutation()
	const [resendSignUp, { isLoading: isResending }] = useResendSignUpMutation()
	const [error, setError] = useState<string | null>(null)
	const [info, setInfo] = useState<string | null>(null)
	const [pendingEmail, setPendingEmail] = useState<string | null>(null)
	// Cognito confirms by username; the email alias is inactive until then.
	const [pendingUsername, setPendingUsername] = useState<string | null>(null)

	const form = useForm<SignUpFormValues>({
		defaultValues: {
			name: '',
			email: '',
			password: '',
			confirmPassword: '',
			role: '',
		},
	})

	const {
		register,
		handleSubmit,
		getValues,
		formState: { errors },
	} = form

	const codeForm = useForm<ConfirmFormValues>({
		defaultValues: { code: '' },
	})

	async function onSubmit(values: SignUpFormValues) {
		setError(null)
		setInfo(null)

		try {
			const { name, email, password, role } = values
			if (role !== 'user' && role !== 'admin') {
				setError('Role is required')
				return
			}
			const response = await signUp({
				name,
				email,
				password,
				role,
			}).unwrap()
			setPendingUsername(response.data.username)
			setPendingEmail(response.data.email)
		} catch (err: unknown) {
			setError(getApiErrorMessage(err, 'Sign up failed. Please try again.'))
		}
	}

	async function onConfirm({ code }: ConfirmFormValues) {
		if (!pendingEmail || !pendingUsername) return
		setError(null)
		setInfo(null)

		try {
			await confirmSignUp({
				email: pendingEmail,
				username: pendingUsername,
				code,
			}).unwrap()
			push('/login')
		} catch (err: unknown) {
			setError(
				getApiErrorMessage(
					err,
					'Could not confirm your email. Please try again.',
				),
			)
		}
	}

	async function onResend() {
		if (!pendingEmail || !pendingUsername) return
		setError(null)
		setInfo(null)

		try {
			await resendSignUp({
				email: pendingEmail,
				username: pendingUsername,
			}).unwrap()
			setInfo('A new confirmation code was sent.')
		} catch (err: unknown) {
			setError(
				getApiErrorMessage(
					err,
					'Could not resend the confirmation code. Please try again.',
				),
			)
		}
	}

	const fields: ReusableFieldConfig<SignUpFormValues>[] = useMemo(
		() => buildSignupFormFields({ roleOptions, getValues }),
		[getValues],
	)

	return (
		<div className="flex w-full justify-center">
			<div className="w-full max-w-md rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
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
							className="flex flex-col gap-4"
							noValidate
						>
							<div className="flex flex-col gap-2">
								<label
									htmlFor="code"
									className="text-sm font-semibold text-gray-900"
								>
									Confirmation code
								</label>
								<input
									id="code"
									inputMode="numeric"
									autoComplete="one-time-code"
									maxLength={6}
									aria-invalid={!!codeForm.formState.errors.code}
									aria-describedby={
										codeForm.formState.errors.code ? 'code-error' : undefined
									}
									className={`${INPUT_CLASS} tracking-widest`}
									{...codeForm.register('code', {
										required: 'Code is required',
										pattern: {
											value: /^\d{6}$/,
											message: 'Enter the 6-digit code',
										},
									})}
								/>
								{codeForm.formState.errors.code ? (
									<p id="code-error" className="text-sm text-red-600">
										{codeForm.formState.errors.code.message}
									</p>
								) : null}
							</div>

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
								className={`h-10 w-full rounded-lg text-sm font-medium text-white transition ${
									isConfirming
										? 'cursor-not-allowed bg-blue-300'
										: 'bg-blue-500 hover:bg-blue-600'
								}`}
							>
								Confirm
							</button>
							<button
								type="button"
								disabled={isResending || isConfirming}
								onClick={() => void onResend()}
								className={`text-left text-sm ${
									isResending || isConfirming
										? 'cursor-not-allowed text-gray-400'
										: 'text-blue-600 hover:underline'
								}`}
							>
								{isResending
									? 'Sending a new code…'
									: 'Resend confirmation code'}
							</button>
						</form>
					</>
				) : (
					<>
						<div className="mb-6">
							<h1 className="text-2xl font-semibold text-gray-900">Sign up</h1>
							<p className="text-sm text-gray-500">
								Register your new account.
							</p>
						</div>

						<form
							onSubmit={handleSubmit(onSubmit)}
							className="flex flex-col gap-4"
							noValidate
						>
							{fields.map((field) => {
								const fieldError = errors[field.name]?.message
								const hasFieldError = typeof fieldError === 'string'
								const errorId = `${field.name}-error`

								return (
									<div key={field.name} className="flex flex-col gap-2">
										<label
											htmlFor={field.name}
											className="text-sm font-semibold text-gray-900"
										>
											{field.label}
										</label>

										{field.type === 'select' ? (
											<select
												id={field.name}
												aria-invalid={hasFieldError}
												aria-describedby={hasFieldError ? errorId : undefined}
												{...register(field.name, field.rules)}
												className={INPUT_CLASS}
											>
												{field.placeholder ? (
													<option value="">{field.placeholder}</option>
												) : null}
												{field.options?.map((option) => (
													<option key={option.value} value={option.value}>
														{option.label}
													</option>
												))}
											</select>
										) : field.type === 'password' ? (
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
								disabled={isSignUpLoading}
								className={`h-10 w-full rounded-lg text-sm font-medium text-white transition ${
									isSignUpLoading
										? 'cursor-not-allowed bg-blue-300'
										: 'bg-blue-500 hover:bg-blue-600'
								}`}
							>
								Register
							</button>
						</form>

						<p className="mt-6 text-center text-xs text-gray-500">
							Already have an account? Sign in{' '}
							<Link className="text-blue-600 hover:underline" href="/login">
								here
							</Link>
						</p>
					</>
				)}
			</div>
		</div>
	)
}
