import { createHash, createHmac, createPublicKey, randomBytes, randomUUID } from 'crypto';
import type { JsonWebKey, KeyObject } from 'crypto';
import {
	AdminGetUserCommand,
	ChangePasswordCommand,
	CognitoIdentityProviderClient,
	ConfirmForgotPasswordCommand,
	ConfirmSignUpCommand,
	ForgotPasswordCommand,
	InitiateAuthCommand,
	ListUsersCommand,
	RespondToAuthChallengeCommand,
	SignUpCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import jwt from 'jsonwebtoken';
import { getCognitoConfig, getCognitoGoogleConfig } from '#config/env.ts';
import logger from '#config/logger.ts';
import { AppError } from '#error/AppError.ts';

interface CognitoJwk extends JsonWebKey {
	kid?: string;
}

export interface CognitoIdTokenClaims {
	sub: string;
	email?: string;
	email_verified?: boolean | string;
	name?: string;
	token_use?: string;
	'custom:role'?: string;
}

interface TokenResponse {
	id_token?: string;
}

export interface GoogleProfile {
	sub: string;
	email: string;
	name: string;
}

export type PasswordSignInResult =
	| { status: 'signed_in'; idToken: string; accessToken: string }
	| { status: 'new_password_required'; session: string; username: string };

const base64Url = (buf: Buffer) => buf.toString('base64url');

let cognitoClient: CognitoIdentityProviderClient | null = null;

/** Lazily created so the server boots without Cognito settings. */
export const getCognitoClient = () => {
	if (!cognitoClient) {
		cognitoClient = new CognitoIdentityProviderClient({
			region: getCognitoConfig().region,
		});
	}
	return cognitoClient;
};

/** Maps SDK errors to AppErrors that are safe to show to the client. */
const mapCognitoError = (error: unknown): never => {
	const name = (error as { name?: string })?.name;
	const message = (error as { message?: string })?.message;
	switch (name) {
		case 'NotAuthorizedException':
		case 'UserNotFoundException':
			throw new AppError('Invalid credentials', 401);
		case 'UserNotConfirmedException':
			throw new AppError('Please confirm your email before signing in', 403);
		case 'UsernameExistsException':
			throw new AppError('Email already exists', 409);
		case 'AliasExistsException':
			// Raised on confirmation when another confirmed user already owns
			// this email alias.
			throw new AppError(
				'An account with this email already exists. Sign in or reset your password.',
				409,
			);
		case 'CodeMismatchException':
			throw new AppError('Invalid confirmation code', 400);
		case 'ExpiredCodeException':
			throw new AppError('Confirmation code has expired', 400);
		case 'InvalidPasswordException':
		case 'InvalidParameterException':
			throw new AppError(message ?? 'Invalid request', 400);
		case 'LimitExceededException':
		case 'TooManyRequestsException':
			throw new AppError('Too many attempts, please try again later', 429);
	}
	logger.error('Cognito request failed', error);
	throw new AppError('Authentication service error', 502);
};

const run = <T>(request: Promise<T>): Promise<T> =>
	request.catch((error: unknown) => mapCognitoError(error));

/** SECRET_HASH is only needed when the app client has a secret. */
const secretHash = (username: string): string | undefined => {
	const { clientId, clientSecret } = getCognitoConfig();
	if (!clientSecret) return undefined;
	return createHmac('sha256', clientSecret)
		.update(`${username}${clientId}`)
		.digest('base64');
};

// Same deadline policy as psgc.service.ts: one 10s signal per request.
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Fetches and, for successful responses, reads the JSON body under a single
 * deadline, so a stalled body cannot hang the request. Timeouts, network
 * errors and invalid JSON become a retryable 502. Non-2xx responses are
 * returned for the caller to map.
 */
const fetchJsonWithDeadline = async <T>(
	url: string,
	init: RequestInit,
	label: string,
): Promise<{ ok: boolean; status: number; body: T | null }> => {
	try {
		const res = await fetch(url, {
			...init,
			signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
		});
		const body = res.ok ? ((await res.json()) as T) : null;
		return { ok: res.ok, status: res.status, body };
	} catch (error) {
		logger.error(`${label} request failed`, error);
		throw new AppError('Authentication service unavailable', 502);
	}
};

const jwksCacheTtlMs = 60 * 60 * 1000;
let jwksCache: { keys: Map<string, KeyObject>; fetchedAt: number } | null =
	null;

const loadKeys = async (jwksUri: string, force = false) => {
	if (
		!force &&
		jwksCache &&
		Date.now() - jwksCache.fetchedAt < jwksCacheTtlMs
	) {
		return jwksCache.keys;
	}
	const { ok, body } = await fetchJsonWithDeadline<{ keys: CognitoJwk[] }>(
		jwksUri,
		{},
		'Cognito JWKS',
	);
	if (!ok || !body) {
		throw new AppError('Unable to load Cognito signing keys', 502);
	}
	// The cache is only replaced after a complete, valid load, so a timeout
	// or failure above leaves the existing keys in place.
	const keys = new Map<string, KeyObject>();
	for (const jwk of body.keys) {
		if (jwk.kid) {
			keys.set(jwk.kid, createPublicKey({ key: jwk, format: 'jwk' }));
		}
	}
	jwksCache = { keys, fetchedAt: Date.now() };
	return keys;
};

/** Verifies a Cognito ID token signature, issuer, audience and token_use. */
export const verifyIdToken = async (
	idToken: string,
): Promise<CognitoIdTokenClaims> => {
	const config = getCognitoConfig();
	const decoded = jwt.decode(idToken, { complete: true });
	const kid = decoded?.header.kid;
	if (!kid) throw new AppError('Invalid ID token', 401);

	const jwksUri = `${config.issuer}/.well-known/jwks.json`;
	let keys = await loadKeys(jwksUri);
	if (!keys.has(kid)) keys = await loadKeys(jwksUri, true);
	const key = keys.get(kid);
	if (!key) throw new AppError('Unknown ID token signing key', 401);

	const claims = jwt.verify(idToken, key, {
		algorithms: ['RS256'],
		issuer: config.issuer,
		audience: config.clientId,
	}) as CognitoIdTokenClaims;

	if (claims.token_use !== 'id') {
		throw new AppError('Invalid token use', 401);
	}
	return claims;
};

/* ----------------------------- Email + password ---------------------------- */

/**
 * Creates an unconfirmed Cognito user. The username is a random UUID because
 * the pool uses email as an alias, which rejects email-formatted usernames.
 */
export const signUpUser = async ({
	email,
	name,
	password,
}: {
	email: string;
	name: string;
	password: string;
}) => {
	const config = getCognitoConfig();
	const username = randomUUID();
	const response = await run(
		getCognitoClient().send(
			new SignUpCommand({
				ClientId: config.clientId,
				Username: username,
				Password: password,
				SecretHash: secretHash(username),
				UserAttributes: [
					{ Name: 'email', Value: email },
					{ Name: 'name', Value: name },
					// Informational only; authorization uses the database role.
					{ Name: 'custom:role', Value: 'user' },
				],
			}),
		),
	);
	// The username is returned because an email alias is not active until the
	// user is confirmed, so confirmation must use the original username.
	return { sub: response.UserSub, username };
};

export const confirmSignUp = async (username: string, code: string) => {
	const config = getCognitoConfig();
	await run(
		getCognitoClient().send(
			new ConfirmSignUpCommand({
				ClientId: config.clientId,
				Username: username,
				ConfirmationCode: code,
				SecretHash: secretHash(username),
			}),
		),
	);
};

/** Reads the profile of a Cognito user, used to create the Prisma row. */
export const getCognitoUser = async (username: string) => {
	const response = await run(
		getCognitoClient().send(
			new AdminGetUserCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				Username: username,
			}),
		),
	);
	const attribute = (name: string) =>
		response.UserAttributes?.find((item) => item.Name === name)?.Value;
	const sub = attribute('sub');
	const email = attribute('email');
	if (!sub || !email) throw new AppError('Account not found', 404);
	return {
		sub,
		email,
		emailVerified: attribute('email_verified') === 'true',
		name: attribute('name') ?? email.split('@')[0],
	};
};

/**
 * Resolves the Cognito username of the identity linked by `sub`. Needs the
 * `cognito-idp:ListUsers` permission on the user pool.
 */
export const findUsernameBySub = async (sub: string) => {
	// The filter is a quoted string, so refuse anything that could break out.
	if (!/^[\w-]+$/.test(sub)) throw new AppError('Account not found', 404);
	const response = await run(
		getCognitoClient().send(
			new ListUsersCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				Filter: `sub = "${sub}"`,
				Limit: 1,
			}),
		),
	);
	const username = response.Users?.[0]?.Username;
	if (!username) throw new AppError('Account not found', 404);
	return username;
};

export const signInWithPassword = async (
	email: string,
	password: string,
): Promise<PasswordSignInResult> => {
	const config = getCognitoConfig();
	const hash = secretHash(email);
	const response = await run(
		getCognitoClient().send(
			new InitiateAuthCommand({
				ClientId: config.clientId,
				AuthFlow: 'USER_PASSWORD_AUTH',
				AuthParameters: {
					USERNAME: email,
					PASSWORD: password,
					...(hash ? { SECRET_HASH: hash } : {}),
				},
			}),
		),
	);

	if (response.ChallengeName === 'NEW_PASSWORD_REQUIRED' && response.Session) {
		return {
			status: 'new_password_required',
			session: response.Session,
			// Signing in with the email alias returns the canonical username
			// here; the challenge response and its SECRET_HASH must use it.
			username: response.ChallengeParameters?.USERNAME ?? email,
		};
	}
	const idToken = response.AuthenticationResult?.IdToken;
	const accessToken = response.AuthenticationResult?.AccessToken;
	if (!idToken || !accessToken) {
		throw new AppError('Invalid credentials', 401);
	}
	return { status: 'signed_in', idToken, accessToken };
};

/** Completes the NEW_PASSWORD_REQUIRED challenge and returns an ID token. */
export const respondToNewPassword = async ({
	username,
	session,
	password,
}: {
	username: string;
	session: string;
	password: string;
}) => {
	const config = getCognitoConfig();
	const hash = secretHash(username);
	const response = await run(
		getCognitoClient().send(
			new RespondToAuthChallengeCommand({
				ClientId: config.clientId,
				ChallengeName: 'NEW_PASSWORD_REQUIRED',
				Session: session,
				ChallengeResponses: {
					USERNAME: username,
					NEW_PASSWORD: password,
					...(hash ? { SECRET_HASH: hash } : {}),
				},
			}),
		),
	);
	const idToken = response.AuthenticationResult?.IdToken;
	if (!idToken) throw new AppError('Invalid credentials', 401);
	return idToken;
};

/**
 * Starts a reset. Always resolves for unknown or unconfirmed accounts so the
 * endpoint cannot be used to discover which emails are registered.
 */
export const requestPasswordReset = async (email: string) => {
	const config = getCognitoConfig();
	try {
		await getCognitoClient().send(
			new ForgotPasswordCommand({
				ClientId: config.clientId,
				Username: email,
				SecretHash: secretHash(email),
			}),
		);
	} catch (error) {
		const name = (error as { name?: string })?.name;
		if (
			name === 'UserNotFoundException' ||
			name === 'InvalidParameterException' ||
			name === 'NotAuthorizedException'
		) {
			logger.info(`Password reset requested for unavailable account`);
			return;
		}
		mapCognitoError(error);
	}
};

export const confirmPasswordReset = async ({
	email,
	code,
	password,
}: {
	email: string;
	code: string;
	password: string;
}) => {
	const config = getCognitoConfig();
	await run(
		getCognitoClient().send(
			new ConfirmForgotPasswordCommand({
				ClientId: config.clientId,
				Username: email,
				ConfirmationCode: code,
				Password: password,
				SecretHash: secretHash(email),
			}),
		),
	);
};

/**
 * Verifies the old password through InitiateAuth, confirms the signed-in
 * identity is `expectedSub`, then changes the password.
 */
export const changePassword = async ({
	username,
	expectedSub,
	oldPassword,
	newPassword,
}: {
	username: string;
	expectedSub: string;
	oldPassword: string;
	newPassword: string;
}) => {
	const session = await signInWithPassword(username, oldPassword);
	if (session.status !== 'signed_in') {
		throw new AppError('Current password is incorrect', 401);
	}
	const claims = await verifyIdToken(session.idToken);
	if (claims.sub !== expectedSub) {
		throw new AppError('Account does not match the signed-in user', 403);
	}
	await run(
		getCognitoClient().send(
			new ChangePasswordCommand({
				AccessToken: session.accessToken,
				PreviousPassword: oldPassword,
				ProposedPassword: newPassword,
			}),
		),
	);
};

/* ---------------------------------- Google --------------------------------- */

/**
 * Builds the Cognito hosted-UI authorize URL that skips the Cognito login
 * page and goes straight to Google. Returns the values the caller must
 * remember (in a cookie) to validate the callback.
 */
export const buildGoogleAuthorizeUrl = () => {
	const config = { ...getCognitoConfig(), ...getCognitoGoogleConfig() };
	const state = base64Url(randomBytes(24));
	const verifier = base64Url(randomBytes(48));
	const challenge = base64Url(createHash('sha256').update(verifier).digest());

	const url = new URL(`${config.domain}/oauth2/authorize`);
	url.search = new URLSearchParams({
		response_type: 'code',
		client_id: config.clientId,
		redirect_uri: config.redirectUri,
		scope: 'openid email profile',
		identity_provider: 'Google',
		state,
		code_challenge: challenge,
		code_challenge_method: 'S256',
	}).toString();

	return { url: url.toString(), state, verifier };
};

/**
 * Exchanges the authorization code at Cognito's token endpoint and returns
 * the verified Google profile carried by the ID token.
 */
export const exchangeCodeForProfile = async (
	code: string,
	verifier: string,
): Promise<GoogleProfile> => {
	const config = { ...getCognitoConfig(), ...getCognitoGoogleConfig() };
	const headers: Record<string, string> = {
		'Content-Type': 'application/x-www-form-urlencoded',
	};
	if (config.clientSecret) {
		const basic = Buffer.from(
			`${config.clientId}:${config.clientSecret}`,
		).toString('base64');
		headers.Authorization = `Basic ${basic}`;
	}

	const { ok, status, body } = await fetchJsonWithDeadline<TokenResponse>(
		`${config.domain}/oauth2/token`,
		{
			method: 'POST',
			headers,
			body: new URLSearchParams({
				grant_type: 'authorization_code',
				client_id: config.clientId,
				code,
				redirect_uri: config.redirectUri,
				code_verifier: verifier,
			}).toString(),
		},
		'Cognito token exchange',
	);

	if (!ok) {
		logger.error(`Cognito token exchange failed: ${status}`);
		throw new AppError('Google sign-in failed', 401);
	}

	const idToken = body?.id_token;
	if (!idToken) throw new AppError('Google sign-in failed', 401);

	const claims = await verifyIdToken(idToken);
	const verified =
		claims.email_verified === true || claims.email_verified === 'true';
	if (!claims.email || !verified) {
		throw new AppError('Google account email is not verified', 403);
	}

	return {
		sub: claims.sub,
		email: claims.email.toLowerCase(),
		name: claims.name?.trim() || claims.email.split('@')[0],
	};
};
