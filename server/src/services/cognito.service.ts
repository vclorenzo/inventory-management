import { createHash, createHmac, createPublicKey, randomBytes, randomUUID } from 'crypto';
import type { JsonWebKey, KeyObject } from 'crypto';
import {
	AdminCreateUserCommand,
	AdminDeleteUserCommand,
	AdminLinkProviderForUserCommand,
	AdminUpdateUserAttributesCommand,
	DescribeUserPoolCommand,
	AdminGetUserCommand,
	AdminSetUserPasswordCommand,
	ChangePasswordCommand,
	CognitoIdentityProviderClient,
	ConfirmForgotPasswordCommand,
	ConfirmSignUpCommand,
	ForgotPasswordCommand,
	InitiateAuthCommand,
	ListUsersCommand,
	ResendConfirmationCodeCommand,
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
	/** Hosted domain when the account is Google Workspace / Cloud Identity. */
	hd?: string;
	'custom:role'?: string;
	'cognito:username'?: string;
}

interface TokenResponse {
	id_token?: string;
}

export interface GoogleProfile {
	sub: string;
	email: string;
	name: string;
	/** Cognito username. `Google_<sub>` means the identity is not linked. */
	username?: string;
	/** Present when Cognito forwards Google's Workspace hosted-domain claim. */
	hd?: string;
}

/**
 * Federated (unlinked) Google profiles are named `Google_<subject>`. Cognito
 * has returned this in different cases (for example `google_...`), so the
 * check ignores case.
 */
export const isFederatedUsername = (username?: string) =>
	Boolean(username && /^google_/i.test(username));

/**
 * True when Google is authoritative for the address (Gmail, or verified
 * Workspace/Cloud Identity with `hd`). Only then may an existing native
 * account be linked from Google without a separate ownership challenge.
 * @see https://developers.google.com/identity/sign-in/web/backend-auth
 */
export const isGoogleAuthoritativeEmail = (email: string, hd?: string) => {
	const normalized = email.trim().toLowerCase();
	const at = normalized.lastIndexOf('@');
	if (at < 0) return false;
	const domain = normalized.slice(at + 1);
	if (domain === 'gmail.com' || domain === 'googlemail.com') return true;
	const hosted = hd?.trim().toLowerCase();
	return Boolean(hosted && domain === hosted);
};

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
	role = 'user',
}: {
	email: string;
	name: string;
	password: string;
	role?: 'user' | 'admin';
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
					// Copied into the Prisma role on email confirmation.
					{ Name: 'custom:role', Value: role },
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

/** Sends a new sign-up confirmation code for an unconfirmed username. */
export const resendSignUpCode = async (username: string) => {
	const config = getCognitoConfig();
	await run(
		getCognitoClient().send(
			new ResendConfirmationCodeCommand({
				ClientId: config.clientId,
				Username: username,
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
	const rawRole = attribute('custom:role');
	const role = rawRole === 'admin' || rawRole === 'user' ? rawRole : 'user';
	return {
		sub,
		email,
		emailVerified: attribute('email_verified') === 'true',
		name: attribute('name') ?? email.split('@')[0],
		role,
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

/**
 * True when a confirmed native (non-federated) user owns this email. Needs
 * the `cognito-idp:ListUsers` permission.
 */
export const hasNativeUserWithEmail = async (email: string) =>
	(await findNativeUsernameByEmail(email)) !== null;

/**
 * Username of a confirmed native (non-federated) user that owns this email,
 * or null. Follows PaginationToken because a page can hold only federated or
 * unconfirmed users while a native match sits on a later one. Needs the
 * `cognito-idp:ListUsers` permission.
 */
export const findNativeUsernameByEmail = async (email: string) => {
	let paginationToken: string | undefined;
	do {
		const response = await run(
			getCognitoClient().send(
				new ListUsersCommand({
					UserPoolId: getCognitoConfig().userPoolId,
					// Quotes and backslashes are stripped so the value cannot break
					// out of the quoted filter.
					Filter: `email = "${email.replace(/["\\]/g, '')}"`,
					PaginationToken: paginationToken,
				}),
			),
		);
		const native = (response.Users ?? []).find(
			(user) =>
				user.UserStatus !== 'EXTERNAL_PROVIDER' &&
				user.UserStatus !== 'UNCONFIRMED' &&
				// Username guard: a Google_ profile can become CONFIRMED if a
				// password was set on it; never treat that as a native destination.
				!isFederatedUsername(user.Username),
		);
		if (native) return native.Username ?? null;
		paginationToken = response.PaginationToken;
	} while (paginationToken);
	return null;
};

const readAdminUser = async (username: string) => {
	try {
		return await getCognitoClient().send(
			new AdminGetUserCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				Username: username,
			}),
		);
	} catch (error) {
		if ((error as { name?: string }).name === 'UserNotFoundException') {
			return null;
		}
		mapCognitoError(error);
	}
};

/** True when this Cognito username is stuck awaiting a permanent password. */
export const isForceChangePasswordUser = async (username: string) => {
	const user = await readAdminUser(username);
	return user?.UserStatus === 'FORCE_CHANGE_PASSWORD';
};

/**
 * Native user left in FORCE_CHANGE_PASSWORD after AdminCreateUser succeeded
 * but password assignment failed. Lookup is by email alias.
 */
const findForceChangePasswordUserByEmail = async (email: string) => {
	const response = await readAdminUser(email);
	if (!response || response.UserStatus !== 'FORCE_CHANGE_PASSWORD') {
		return null;
	}
	const username = response.Username;
	if (!username || isFederatedUsername(username)) return null;
	const sub = response.UserAttributes?.find(
		(item) => item.Name === 'sub',
	)?.Value;
	if (!sub) return null;
	return { username, sub };
};

/**
 * Creates a confirmed native user with the given permanent password. The
 * username is a random UUID because the pool uses email as an alias.
 * Returns the username and `sub` so callers can record the subject without a
 * follow-up profile read.
 *
 * If a prior attempt created the user but failed to assign the password, the
 * retained FORCE_CHANGE_PASSWORD account is reused instead of creating again
 * (which would hit an email-alias conflict).
 */
export const createNativeUser = async ({
	email,
	name,
	password,
}: {
	email: string;
	name: string;
	password: string;
}) => {
	const config = getCognitoConfig();

	const completePassword = async (username: string, sub: string) => {
		await setPermanentPassword(username, password);
		return { username, sub };
	};

	const retained = await findForceChangePasswordUserByEmail(email);
	if (retained) {
		return completePassword(retained.username, retained.sub);
	}

	const username = randomUUID();
	let created;
	try {
		created = await run(
			getCognitoClient().send(
				new AdminCreateUserCommand({
					UserPoolId: config.userPoolId,
					Username: username,
					MessageAction: 'SUPPRESS',
					UserAttributes: [
						{ Name: 'email', Value: email },
						{ Name: 'email_verified', Value: 'true' },
						{ Name: 'name', Value: name },
						// Informational only; authorization uses the database role.
						{ Name: 'custom:role', Value: 'user' },
					],
				}),
			),
		);
	} catch (error) {
		// Create lost a race on the email alias; reuse a retained incomplete
		// account when present so retries do not keep failing on AliasExists.
		if (
			error instanceof AppError &&
			error.statusCode === 409 &&
			error.message.includes('already exists')
		) {
			const again = await findForceChangePasswordUserByEmail(email);
			if (again) return completePassword(again.username, again.sub);
		}
		throw error;
	}

	const sub = created.User?.Attributes?.find(
		(item) => item.Name === 'sub',
	)?.Value;
	if (!sub) throw new AppError('Account not found', 404);

	// On failure the FORCE_CHANGE_PASSWORD user is retained for retry above.
	// Callers must not record the subject as imported until this succeeds.
	return completePassword(username, sub);
};

/**
 * True when this Cognito user has a linked Google identity. When `googleSub`
 * is set, requires that specific Google subject rather than any Google link.
 */
export const hasLinkedGoogleIdentity = async (
	username: string,
	googleSub?: string,
) => {
	const response = await run(
		getCognitoClient().send(
			new AdminGetUserCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				Username: username,
			}),
		),
	);
	const raw = response.UserAttributes?.find(
		(item) => item.Name === 'identities',
	)?.Value;
	if (!raw) return false;
	try {
		const identities = JSON.parse(raw) as Array<{
			providerName?: string;
			userId?: string;
		}>;
		return identities.some(
			(item) =>
				item.providerName === 'Google' &&
				(googleSub === undefined || item.userId === googleSub),
		);
	} catch {
		return false;
	}
};

/**
 * Links a Google identity to a native user with AdminLinkProviderForUser so
 * signing in with Google returns the native user. The federated profile for
 * `googleSub` must not exist, so delete it first. Needs
 * `cognito-idp:AdminLinkProviderForUser`.
 */
export const linkGoogleIdentity = async (
	nativeUsername: string,
	googleSub: string,
) => {
	try {
		await getCognitoClient().send(
			new AdminLinkProviderForUserCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				DestinationUser: {
					ProviderName: 'Cognito',
					ProviderAttributeValue: nativeUsername,
				},
				SourceUser: {
					ProviderName: 'Google',
					ProviderAttributeName: 'Cognito_Subject',
					ProviderAttributeValue: googleSub,
				},
			}),
		);
	} catch (error) {
		const name = (error as { name?: string })?.name;
		const message = (error as { message?: string })?.message ?? '';
		// Conflict covers both "already linked to this destination" (retry /
		// Pre sign-up) and "already linked to a different user". Only the
		// former is success; Cognito does not distinguish in the exception.
		if (
			name === 'ResourceConflictException' ||
			/already.*(linked|exists|associated)/i.test(message)
		) {
			if (await hasLinkedGoogleIdentity(nativeUsername, googleSub)) {
				return;
			}
			throw new AppError(
				'This Google account is already linked to a different user',
				409,
			);
		}
		mapCognitoError(error);
	}
};

/**
 * True when the pool has a Pre sign-up Lambda attached. The legacy Google
 * migration deletes a federated profile, which is only safe when that
 * Lambda will link the identity again. Needs `cognito-idp:DescribeUserPool`.
 */
export const isPreSignUpTriggerConfigured = async () => {
	const response = await run(
		getCognitoClient().send(
			new DescribeUserPoolCommand({
				UserPoolId: getCognitoConfig().userPoolId,
			}),
		),
	);
	return Boolean(response.UserPool?.LambdaConfig?.PreSignUp);
};

/** Sets a permanent password without the old one (admin API). */
export const setPermanentPassword = async (
	username: string,
	password: string,
) => {
	// Legacy Google profiles must be migrated to a native user first; setting
	// a password here would turn them into a CONFIRMED federated destination.
	if (isFederatedUsername(username)) {
		throw new AppError(
			'Refusing to set a password on a federated user',
			400,
		);
	}
	await run(
		getCognitoClient().send(
			new AdminSetUserPasswordCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				Username: username,
				Password: password,
				Permanent: true,
			}),
		),
	);
};

/**
 * Deletes a federated `Google_<sub>` profile so the Pre sign-up Lambda can
 * link that Google identity to a native user on the next sign-in.
 *
 * After AdminLinkProviderForUser, AdminGetUser/AdminDeleteUser on
 * `Google_<sub>` resolve to the linked native user. A delayed second
 * callback must not delete that native account, so we only delete when the
 * looked-up profile is still an unlinked EXTERNAL_PROVIDER federated row.
 */
export const deleteFederatedUser = async (username: string) => {
	if (!isFederatedUsername(username)) {
		throw new AppError('Refusing to delete a non-federated user', 400);
	}
	try {
		const user = await getCognitoClient().send(
			new AdminGetUserCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				Username: username,
			}),
		);
		// Linked identity: Cognito returns the native destination here.
		if (
			!isFederatedUsername(user.Username) ||
			user.UserStatus !== 'EXTERNAL_PROVIDER'
		) {
			return;
		}
		await getCognitoClient().send(
			new AdminDeleteUserCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				Username: user.Username,
			}),
		);
	} catch (error) {
		// Already removed by a prior upgrade attempt that failed later.
		if ((error as { name?: string }).name === 'UserNotFoundException') {
			return;
		}
		mapCognitoError(error);
	}
};

/**
 * Removes the Cognito user for `sub` so they cannot sign in. Missing users
 * are treated as already removed (recovery after a prior partial delete).
 */
export const deleteUserBySub = async (sub: string) => {
	let username: string;
	try {
		username = await findUsernameBySub(sub);
	} catch (error) {
		if (error instanceof AppError && error.statusCode === 404) return;
		throw error;
	}
	try {
		await getCognitoClient().send(
			new AdminDeleteUserCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				Username: username,
			}),
		);
	} catch (error) {
		if ((error as { name?: string }).name === 'UserNotFoundException') {
			return;
		}
		mapCognitoError(error);
	}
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
			// Signing in with the email alias returns the canonical username in
			// USER_ID_FOR_SRP (not an alias); the challenge response and its
			// SECRET_HASH must use it.
			username:
				response.ChallengeParameters?.USER_ID_FOR_SRP ??
				response.ChallengeParameters?.USERNAME ??
				email,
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

/** Marks email verified on a native user (admin). No-op when already verified. */
export const ensureEmailVerified = async (username: string) => {
	if (isFederatedUsername(username)) return;
	const user = await readAdminUser(username);
	if (!user) return;
	const emailVerified =
		user.UserAttributes?.find((item) => item.Name === 'email_verified')
			?.Value === 'true';
	if (emailVerified) return;
	await run(
		getCognitoClient().send(
			new AdminUpdateUserAttributesCommand({
				UserPoolId: getCognitoConfig().userPoolId,
				Username: username,
				UserAttributes: [{ Name: 'email_verified', Value: 'true' }],
			}),
		),
	);
};

/**
 * Makes a native Cognito user eligible for ForgotPassword: permanent password
 * when stuck in FORCE_CHANGE_PASSWORD, and a verified email (required delivery
 * attribute). Migrated/admin-created accounts often miss one of these; Cognito
 * then returns InvalidParameterException which the public endpoint swallows.
 *
 * Invariant: marking email_verified here is safe only because eligible
 * natives cannot self-assign an unverified address through this app.
 * Sign-up stays UNCONFIRMED (excluded from native reset heal) until the
 * confirmation code proves ownership; createNativeUser and cognito-import
 * set or restore verified email from admin/import provenance; profile
 * updates do not change Cognito email. Without that provenance, do not
 * verify before ConfirmForgotPassword succeeds.
 */
const prepareNativeUserForPasswordReset = async (username: string) => {
	if (isFederatedUsername(username)) return;

	const user = await readAdminUser(username);
	if (!user) return;

	if (user.UserStatus === 'FORCE_CHANGE_PASSWORD') {
		await setPermanentPassword(
			username,
			`${randomBytes(24).toString('base64url')}Aa1!`,
		);
	}

	await ensureEmailVerified(username);
};

/**
 * Starts a reset. Always resolves for unknown or unconfirmed accounts so the
 * endpoint cannot be used to discover which emails are registered.
 *
 * Prefer the native username when one owns the email: a coexisting Google
 * EXTERNAL_PROVIDER profile can win email-alias lookup and silently block
 * ForgotPassword. Also heal common migration gaps (unverified email /
 * FORCE_CHANGE_PASSWORD) before asking Cognito to send the code.
 */
export const requestPasswordReset = async (email: string) => {
	const config = getCognitoConfig();
	let username = email;
	try {
		const native = await findNativeUsernameByEmail(email);
		if (native) {
			username = native;
			await prepareNativeUserForPasswordReset(native);
		}
	} catch (error) {
		logger.info(
			'Password reset native lookup/heal skipped',
			error instanceof Error ? error.message : error,
		);
	}

	try {
		await getCognitoClient().send(
			new ForgotPasswordCommand({
				ClientId: config.clientId,
				Username: username,
				SecretHash: secretHash(username),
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

/**
 * Confirms a reset with the same username ForgotPassword used. Prefer the
 * native username when one owns the email so the code and SECRET_HASH match
 * the request, and so a coexisting Google EXTERNAL_PROVIDER alias does not
 * receive the confirmation.
 *
 * Returns the Cognito username that was confirmed (native id or email).
 */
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
	let username = email;
	try {
		const native = await findNativeUsernameByEmail(email);
		if (native) username = native;
	} catch (error) {
		logger.info(
			'Password reset confirm native lookup skipped',
			error instanceof Error ? error.message : error,
		);
	}

	await run(
		getCognitoClient().send(
			new ConfirmForgotPasswordCommand({
				ClientId: config.clientId,
				Username: username,
				ConfirmationCode: code,
				Password: password,
				SecretHash: secretHash(username),
			}),
		),
	);
	return username;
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

	const hd = claims.hd?.trim();
	return {
		sub: claims.sub,
		email: claims.email.toLowerCase(),
		name: claims.name?.trim() || claims.email.split('@')[0],
		username: claims['cognito:username'],
		...(hd ? { hd } : {}),
	};
};
