/**
 * Cognito's documented special characters, plus spaces that are neither
 * leading nor trailing. Other non-alphanumerics (for example "é") do not
 * count.
 */
export const COGNITO_SPECIAL_CHARACTER =
  /[\^$*.[\]{}()?"!@#%&/\\,><':;|_~`=+-]|(?<=\S) +(?=\S)/;

/**
 * Mirrors the Cognito user pool password policy and the server's
 * `cognitoPasswordSchema`. Keep the three in sync. Never trims the value.
 */
export function validatePassword(value: string): true | string {
  if (value.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Z]/.test(value)) return "Password must include one uppercase letter";
  if (!/[a-z]/.test(value)) return "Password must include one lowercase letter";
  if (!/\d/.test(value)) return "Password must include one number";
  if (!COGNITO_SPECIAL_CHARACTER.test(value)) {
    return "Password must include one special character";
  }
  if (value !== value.trim()) return "Password must not start or end with a space";
  return true;
}
