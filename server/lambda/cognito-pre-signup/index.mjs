/**
 * Cognito Pre sign-up trigger.
 *
 * On the first Google sign-in (PreSignUp_ExternalProvider) this finds or
 * creates a native Cognito user for the verified Gmail address and links the
 * Google identity to it with AdminLinkProviderForUser. Cognito then signs the
 * user in as the native user, so the app only ever sees one identity per
 * person and the Gmail address works as the email/password login too.
 *
 * Runtime: Node.js 20+ (AWS SDK v3 is bundled with the Lambda runtime).
 */
import { randomBytes, randomUUID } from 'node:crypto';
import {
	AdminCreateUserCommand,
	AdminGetUserCommand,
	AdminLinkProviderForUserCommand,
	AdminSetUserPasswordCommand,
	AdminUpdateUserAttributesCommand,
	CognitoIdentityProviderClient,
	ListUsersCommand,
} from '@aws-sdk/client-cognito-identity-provider';

const client = new CognitoIdentityProviderClient({});

// Satisfies any pool policy: upper, lower, digit and special characters.
const randomPassword = () => `Aa1!${randomBytes(24).toString('base64url')}`;

const attr = (attributes, name) =>
	attributes?.find((item) => item.Name === name)?.Value;

const isFederatedUsername = (username) =>
	Boolean(username && /^google_/i.test(username));

/**
 * Google is authoritative for Gmail and for Workspace/Cloud Identity when
 * `hd` matches the email domain. Only then auto-link onto an existing native.
 */
const isGoogleAuthoritativeEmail = (email, hd) => {
	const normalized = email.trim().toLowerCase();
	const at = normalized.lastIndexOf('@');
	if (at < 0) return false;
	const domain = normalized.slice(at + 1);
	if (domain === 'gmail.com' || domain === 'googlemail.com') return true;
	const hosted = typeof hd === 'string' ? hd.trim().toLowerCase() : '';
	return Boolean(hosted && domain === hosted);
};

/**
 * Migrated natives sometimes have email_verified=false, which blocks
 * ForgotPassword and makes AdminGetUser alias lookup prefer a later Google
 * profile. Google already proved inbox ownership in this trigger.
 */
const ensureEmailVerified = async (userPoolId, username, attributes) => {
	if (attr(attributes, 'email_verified') === 'true') return;
	await client.send(
		new AdminUpdateUserAttributesCommand({
			UserPoolId: userPoolId,
			Username: username,
			UserAttributes: [{ Name: 'email_verified', Value: 'true' }],
		}),
	);
};

const acceptNativeDestination = async (userPoolId, user) => {
	const username = user.Username;
	if (
		!username ||
		isFederatedUsername(username) ||
		user.UserStatus === 'EXTERNAL_PROVIDER' ||
		user.UserStatus === 'UNCONFIRMED'
	) {
		return null;
	}
	await ensureEmailVerified(userPoolId, username, user.UserAttributes);
	return username;
};

/**
 * Resolves the native user that should receive the Google link. Prefer
 * AdminGetUser (alias). When that hits a federated profile or misses because
 * the native email is unverified, fall back to ListUsers.
 */
const findNativeUsernameByEmailAlias = async (userPoolId, email) => {
	try {
		const user = await client.send(
			new AdminGetUserCommand({
				UserPoolId: userPoolId,
				Username: email,
			}),
		);
		const accepted = await acceptNativeDestination(userPoolId, user);
		if (accepted) return accepted;
	} catch (error) {
		if (error.name !== 'UserNotFoundException') throw error;
	}

	let paginationToken;
	do {
		const listed = await client.send(
			new ListUsersCommand({
				UserPoolId: userPoolId,
				Filter: `email = "${email.replace(/["\\]/g, '')}"`,
				PaginationToken: paginationToken,
			}),
		);
		// Confirmed natives only. Unconfirmed sign-ups are excluded; self-service
		// email replacement stays pending until verified when the pool sets
		// AttributesRequireVerificationBeforeUpdate=email (see README).
		const native = (listed.Users ?? []).find(
			(user) =>
				user.UserStatus !== 'EXTERNAL_PROVIDER' &&
				user.UserStatus !== 'UNCONFIRMED' &&
				!isFederatedUsername(user.Username),
		);
		if (native) {
			return acceptNativeDestination(userPoolId, {
				Username: native.Username,
				UserStatus: native.UserStatus,
				UserAttributes: native.Attributes,
			});
		}
		paginationToken = listed.PaginationToken;
	} while (paginationToken);

	return null;
};

/** Creates a confirmed native user with a random, unknown password. */
const createNativeUser = async (userPoolId, email, name) => {
	const username = randomUUID();
	await client.send(
		new AdminCreateUserCommand({
			UserPoolId: userPoolId,
			Username: username,
			MessageAction: 'SUPPRESS',
			UserAttributes: [
				{ Name: 'email', Value: email },
				{ Name: 'email_verified', Value: 'true' },
				{ Name: 'name', Value: name },
				{ Name: 'custom:role', Value: 'user' },
			],
		}),
	);
	// Moves the user from FORCE_CHANGE_PASSWORD to CONFIRMED. The password is
	// never shown to anyone; the user sets their own on first visit.
	await client.send(
		new AdminSetUserPasswordCommand({
			UserPoolId: userPoolId,
			Username: username,
			Password: randomPassword(),
			Permanent: true,
		}),
	);
	return username;
};

/**
 * Native destination for linking: existing alias owner, or a newly created
 * user. If create loses a race on the email alias, resolve the winner and
 * continue.
 */
const resolveDestinationUsername = async (userPoolId, email, name, hd) => {
	const existing = await findNativeUsernameByEmailAlias(userPoolId, email);
	if (existing) {
		if (!isGoogleAuthoritativeEmail(email, hd)) {
			throw new Error(
				'Refusing to link Google identity: email is not a Google-hosted address',
			);
		}
		return existing;
	}

	try {
		return await createNativeUser(userPoolId, email, name);
	} catch (error) {
		if (error.name !== 'AliasExistsException') throw error;
		const raced = await findNativeUsernameByEmailAlias(userPoolId, email);
		if (!raced) throw error;
		if (!isGoogleAuthoritativeEmail(email, hd)) {
			throw new Error(
				'Refusing to link Google identity: email is not a Google-hosted address',
			);
		}
		return raced;
	}
};

export const handler = async (event) => {
	if (event.triggerSource !== 'PreSignUp_ExternalProvider') return event;

	const { userPoolId, userName } = event;
	const attributes = event.request.userAttributes ?? {};
	const email = attributes.email?.trim().toLowerCase();

	const [providerName, ...rest] = userName.split('_');
	const providerSubject = rest.join('_');
	// The username prefix is the provider name; compare ignoring case.
	if (providerName.toLowerCase() !== 'google' || !providerSubject) {
		return event;
	}

	// Never link or create from an email the provider has not verified.
	if (!email || attributes.email_verified !== 'true') {
		throw new Error('Google account email is not verified');
	}

	const destinationUsername = await resolveDestinationUsername(
		userPoolId,
		email,
		attributes.name?.trim() || email.split('@')[0],
		attributes['custom:hd'] ?? attributes.hd,
	);

	await client.send(
		new AdminLinkProviderForUserCommand({
			UserPoolId: userPoolId,
			DestinationUser: {
				ProviderName: 'Cognito',
				ProviderAttributeValue: destinationUsername,
			},
			SourceUser: {
				ProviderName: 'Google',
				ProviderAttributeName: 'Cognito_Subject',
				ProviderAttributeValue: providerSubject,
			},
		}),
	);

	event.response.autoConfirmUser = true;
	event.response.autoVerifyEmail = true;
	return event;
};
