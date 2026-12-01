/**
 * Cognito's documented special characters, plus spaces that are neither
 * leading nor trailing. Other non-alphanumerics (for example "é") do not
 * count.
 */
export const COGNITO_SPECIAL_CHARACTER =
	/[\^$*.[\]{}()?"!@#%&/\\,><':;|_~`=+-]|(?<=\S) +(?=\S)/

export type PasswordRequirement = {
	id: string
	/** Short label for requirement checklists. */
	label: string
	/** Full validation error when this requirement fails. */
	message: string
	test: (password: string) => boolean
}

const characterClassRequirements: PasswordRequirement[] = [
	{
		id: 'uppercase',
		label: 'One uppercase letter',
		message: 'Password must include one uppercase letter',
		test: (password) => /[A-Z]/.test(password),
	},
	{
		id: 'lowercase',
		label: 'One lowercase letter',
		message: 'Password must include one lowercase letter',
		test: (password) => /[a-z]/.test(password),
	},
	{
		id: 'number',
		label: 'One number',
		message: 'Password must include one number',
		test: (password) => /\d/.test(password),
	},
	{
		id: 'special',
		label: 'One special character',
		message: 'Password must include one special character',
		test: (password) => COGNITO_SPECIAL_CHARACTER.test(password),
	},
]

/** Shared Cognito composition checks with a named minimum length. */
export function createPasswordRequirements(
	minLength: number,
): PasswordRequirement[] {
	return [
		{
			id: 'length',
			label: `At least ${minLength} characters`,
			message: `Password must be at least ${minLength} characters`,
			test: (password) => password.length >= minLength,
		},
		...characterClassRequirements,
	]
}

/** Matches the Cognito user pool / server `cognitoPasswordSchema` (min 8). */
export const cognitoPasswordRequirements = createPasswordRequirements(8)

/** Stronger app policy for change/set-password flows (min 12). */
export const strongPasswordRequirements = createPasswordRequirements(12)

const EDGE_SPACE_MESSAGE = 'Password must not start or end with a space'

export function validatePasswordAgainst(
	value: string,
	requirements: PasswordRequirement[],
): true | string {
	for (const requirement of requirements) {
		if (!requirement.test(value)) return requirement.message
	}
	if (value !== value.trim()) return EDGE_SPACE_MESSAGE
	return true
}

/**
 * Mirrors the Cognito user pool password policy and the server's
 * `cognitoPasswordSchema`. Never trims the value.
 */
export function validatePassword(value: string): true | string {
	return validatePasswordAgainst(value, cognitoPasswordRequirements)
}
