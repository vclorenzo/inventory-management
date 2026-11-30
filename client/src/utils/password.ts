import { COGNITO_SPECIAL_CHARACTER } from '@/constants/PasswordPolicy'

export type PasswordRequirement = {
	id: string
	label: string
	test: (password: string) => boolean
}

export const PASSWORD_REQUIREMENTS: PasswordRequirement[] = [
	{
		id: 'length',
		label: 'At least 12 characters',
		test: (password) => password.length >= 12,
	},
	{
		id: 'uppercase',
		label: 'One uppercase letter',
		test: (password) => /[A-Z]/.test(password),
	},
	{
		id: 'lowercase',
		label: 'One lowercase letter',
		test: (password) => /[a-z]/.test(password),
	},
	{
		id: 'number',
		label: 'One number',
		test: (password) => /\d/.test(password),
	},
	{
		id: 'special',
		label: 'One special character',
		test: (password) => COGNITO_SPECIAL_CHARACTER.test(password),
	},
]

export function getPasswordRequirementStatus(password: string) {
	return PASSWORD_REQUIREMENTS.map((requirement) => ({
		id: requirement.id,
		label: requirement.label,
		met: requirement.test(password ?? ''),
	}))
}

export function validatePasswordStrength(password: string) {
	const unmet = getPasswordRequirementStatus(password).filter(
		(requirement) => !requirement.met,
	)
	if (unmet.length > 0) return 'Password does not meet all requirements'
	if (password !== password.trim()) {
		return 'Password must not start or end with a space'
	}
	return true
}
