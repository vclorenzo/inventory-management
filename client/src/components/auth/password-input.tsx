'use client'

import { Eye, EyeOff } from 'lucide-react'
import { forwardRef, useState, type InputHTMLAttributes } from 'react'

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
	function PasswordInput({ className = 'form-control', ...props }, ref) {
		const [showPassword, setShowPassword] = useState(false)

		return (
			<div className="relative">
				<input
					ref={ref}
					type={showPassword ? 'text' : 'password'}
					className={`${className} pr-10`.trim()}
					{...props}
				/>
				<button
					type="button"
					onClick={() => setShowPassword((prev) => !prev)}
					aria-label={showPassword ? 'Hide password' : 'Show password'}
					className="absolute inset-y-0 right-0 flex items-center rounded px-3 text-[#6b7280] hover:text-[#374151] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
				>
					{showPassword ? (
						<EyeOff className="h-4 w-4" aria-hidden="true" />
					) : (
						<Eye className="h-4 w-4" aria-hidden="true" />
					)}
				</button>
			</div>
		)
	},
)

export default PasswordInput
