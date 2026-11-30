import { z } from 'zod';

/**
 * Cognito's documented special characters, plus spaces that are neither
 * leading nor trailing. Other non-alphanumerics (for example "é") do not
 * count.
 */
const COGNITO_SPECIAL_CHARACTER =
  /[\^$*.[\]{}()?"!@#%&/\\,><':;|_~`=+-]|(?<=\S) +(?=\S)/;

/** Mirrors the Cognito user pool password policy. Never trimmed. */
export const cognitoPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must include one uppercase letter')
  .regex(/[a-z]/, 'Password must include one lowercase letter')
  .regex(/\d/, 'Password must include one number')
  .regex(COGNITO_SPECIAL_CHARACTER, 'Password must include one special character')
  .refine(
    (value) => value === value.trim(),
    'Password must not start or end with a space',
  );

// Trim and lowercase first so format and length checks see the final value.
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(255));
const codeSchema = z.string().regex(/^\d{6}$/, 'Code must be 6 digits');

export const signupSchema = z.object({
  name: z.string().min(2).max(255).trim(),
  email: emailSchema,
  password: cognitoPasswordSchema,
  // Role is intentionally not accepted: public sign-up always creates a
  // regular user. Admins are provisioned through trusted channels only.
});

export const confirmSignupSchema = z.object({
  email: emailSchema,
  // The username returned by sign-up; confirmation cannot use the email alias.
  username: z.uuid(),
  code: codeSchema,
});

export const signinSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

export const newPasswordSchema = z.object({
  password: cognitoPasswordSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const confirmForgotPasswordSchema = z.object({
  email: emailSchema,
  code: codeSchema,
  password: cognitoPasswordSchema,
});

const strongPasswordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must include one uppercase letter')
  .regex(/[a-z]/, 'Password must include one lowercase letter')
  .regex(/\d/, 'Password must include one number')
  .regex(COGNITO_SPECIAL_CHARACTER, 'Password must include one special character')
  .refine(
    (value) => value === value.trim(),
    'Password must not start or end with a space',
  );

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1),
  newPassword: strongPasswordSchema,
});
