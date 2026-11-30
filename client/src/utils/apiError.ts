const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null

/**
 * Reads a user-facing message from an API error without trusting its shape.
 * Accepts `unknown` (as caught from `.unwrap()`), checks the `data` payload,
 * and returns `data.message`, then `data.error`, when they are non-empty
 * strings. Anything else returns `fallback`.
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
	const data = isRecord(error) ? error.data : undefined
	if (!isRecord(data)) return fallback

	for (const candidate of [data.message, data.error]) {
		if (typeof candidate === 'string' && candidate.trim() !== '') {
			return candidate
		}
	}
	return fallback
}

/** True when sign-in was rejected because a new password must be set. */
export function isNewPasswordChallenge(error: unknown): boolean {
	return (
		isRecord(error) &&
		error.status === 409 &&
		isRecord(error.data) &&
		error.data.challenge === 'NEW_PASSWORD_REQUIRED'
	)
}
