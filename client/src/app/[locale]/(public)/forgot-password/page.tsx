'use client'

import Link from '@/components/LocalizedLink'
import { validatePassword } from '@/constants/PasswordPolicy'
import { useLocalePath } from '@/hooks/useLocalePath'
import {
	useConfirmForgotPasswordMutation,
	useForgotPasswordMutation,
} from '@/state/internal/authApi'
import { getApiErrorMessage } from '@/utils/apiError'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

const INPUT_CLASS =
	'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 focus:border-blue-500 focus:outline-none'

const BUTTON_CLASS = (isLoading: boolean) =>
	`h-10 w-full rounded-lg text-sm font-medium text-white transition ${
		isLoading ? 'cursor-not-allowed bg-blue-300' : 'bg-blue-500 hover:bg-blue-600'
	}`

type EmailFormValues = { email: string }
type ResetFormValues = { code: string; password: string; confirmPassword: string }

export default function ForgotPasswordPage() {
	const { push } = useLocalePath()
	const [requestReset, { isLoading: isRequesting }] = useForgotPasswordMutation()
	const [confirmReset, { isLoading: isConfirming }] =
		useConfirmForgotPasswordMutation()
	const [email, setEmail] = useState<string | null>(null)
	const [error, setError] = useState<string | null>(null)
	const [notice, setNotice] = useState<string | null>(null)

	const emailForm = useForm<EmailFormValues>({ defaultValues: { email: '' } })
	const resetForm = useForm<ResetFormValues>({
		defaultValues: { code: '', password: '', confirmPassword: '' },
	})

	async function onRequest({ email: value }: EmailFormValues) {
		setError(null)
		setNotice(null)
		try {
			const response = await requestReset({ email: value }).unwrap()
			setEmail(value)
			setNotice(response.message)
		} catch (err: unknown) {
			setError(
				getApiErrorMessage(err, 'Could not send a reset code. Try again.'),
			)
		}
	}

	async function onConfirm({ code, password }: ResetFormValues) {
		if (!email) return
		setError(null)
		try {
			await confirmReset({ email, code, password }).unwrap()
			push('/login')
		} catch (err: unknown) {
			setError(getApiErrorMessage(err, 'Could not reset your password.'))
		}
	}

	return (
		<div className="flex w-full justify-center">
			<div className="w-full max-w-md rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
				<div className="mb-6">
					<h1 className="text-2xl font-semibold text-gray-900">
						Reset password
					</h1>
					<p className="text-sm text-gray-500">
						{email
							? 'Enter the code we emailed you and choose a new password.'
							: 'Enter your email and we will send you a reset code.'}
					</p>
				</div>

				{notice ? (
					<p className="mb-4 text-sm text-gray-600">{notice}</p>
				) : null}
				{error ? (
					<p
						id="forgot-password-request-error"
						role="alert"
						className="mb-4 text-sm text-red-600"
					>
						{error}
					</p>
				) : null}

				{email ? (
					<form
						onSubmit={resetForm.handleSubmit(onConfirm)}
						className="flex flex-col gap-4"
						noValidate
					>
						<div className="flex flex-col gap-2">
							<label htmlFor="code" className="text-sm font-semibold text-gray-900">
								Reset code
							</label>
							<input
								id="code"
								inputMode="numeric"
								autoComplete="one-time-code"
								maxLength={6}
								aria-invalid={!!resetForm.formState.errors.code}
								aria-describedby={
									resetForm.formState.errors.code ? 'code-error' : undefined
								}
								className={INPUT_CLASS}
								{...resetForm.register('code', {
									required: 'Code is required',
									pattern: {
										value: /^\d{6}$/,
										message: 'Enter the 6-digit code',
									},
								})}
							/>
							{resetForm.formState.errors.code ? (
								<p id="code-error" className="text-sm text-red-600">
									{resetForm.formState.errors.code.message}
								</p>
							) : null}
						</div>

						<div className="flex flex-col gap-2">
							<label htmlFor="password" className="text-sm font-semibold text-gray-900">
								New password
							</label>
							<input
								id="password"
								type="password"
								autoComplete="new-password"
								aria-invalid={!!resetForm.formState.errors.password}
								aria-describedby={
									resetForm.formState.errors.password
										? 'password-error'
										: undefined
								}
								className={INPUT_CLASS}
								{...resetForm.register('password', {
									required: 'Password is required',
									validate: validatePassword,
								})}
							/>
							{resetForm.formState.errors.password ? (
								<p id="password-error" className="text-sm text-red-600">
									{resetForm.formState.errors.password.message}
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
							<input
								id="confirmPassword"
								type="password"
								autoComplete="new-password"
								aria-invalid={!!resetForm.formState.errors.confirmPassword}
								aria-describedby={
									resetForm.formState.errors.confirmPassword
										? 'confirmPassword-error'
										: undefined
								}
								className={INPUT_CLASS}
								{...resetForm.register('confirmPassword', {
									required: 'Please confirm your password',
									validate: (value) =>
										value === resetForm.getValues('password') ||
										'Passwords do not match',
								})}
							/>
							{resetForm.formState.errors.confirmPassword ? (
								<p
									id="confirmPassword-error"
									className="text-sm text-red-600"
								>
									{resetForm.formState.errors.confirmPassword.message}
								</p>
							) : null}
						</div>

						<button type="submit" disabled={isConfirming} className={BUTTON_CLASS(isConfirming)}>
							Reset password
						</button>
					</form>
				) : (
					<form
						onSubmit={emailForm.handleSubmit(onRequest)}
						className="flex flex-col gap-4"
						noValidate
					>
						<div className="flex flex-col gap-2">
							<label htmlFor="email" className="text-sm font-semibold text-gray-900">
								Email
							</label>
							<input
								id="email"
								type="email"
								autoComplete="email"
								aria-invalid={!!emailForm.formState.errors.email}
								aria-describedby={
									emailForm.formState.errors.email ? 'email-error' : undefined
								}
								className={INPUT_CLASS}
								{...emailForm.register('email', {
									required: 'Email is required',
									pattern: {
										value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
										message: 'Enter a valid email address',
									},
								})}
							/>
							{emailForm.formState.errors.email ? (
								<p id="email-error" className="text-sm text-red-600">
									{emailForm.formState.errors.email.message}
								</p>
							) : null}
						</div>

						<button type="submit" disabled={isRequesting} className={BUTTON_CLASS(isRequesting)}>
							Send reset code
						</button>
					</form>
				)}

				<p className="mt-6 text-center text-xs text-gray-500">
					Remembered it?{' '}
					<Link className="text-blue-600 hover:underline" href="/login">
						Back to sign in
					</Link>
				</p>
			</div>
		</div>
	)
}
