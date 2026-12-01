import {
	strongPasswordRequirements,
	validatePasswordAgainst,
	type PasswordRequirement,
} from '@/constants/PasswordPolicy'

export type { PasswordRequirement }

/** Checklist + strength checks for change/set-password (min 12). */
export const PASSWORD_REQUIREMENTS = strongPasswordRequirements

export function getPasswordRequirementStatus(password: string) {
	return PASSWORD_REQUIREMENTS.map((requirement) => ({
		id: requirement.id,
		label: requirement.label,
		met: requirement.test(password ?? ''),
	}))
}

export function validatePasswordStrength(password: string) {
	const result = validatePasswordAgainst(password, PASSWORD_REQUIREMENTS)
	if (result === true) return true
	if (result === 'Password must not start or end with a space') return result
	return 'Password does not meet all requirements'
}
