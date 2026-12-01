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
	CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';

const client = new CognitoIdentityProviderClient({});

// Satisfies any pool policy: upper, lower, digit and special characters.
const randomPassword = () => `Aa1!${randomBytes(24).toString('base64url')}`;

const attr = (attributes, name) =>
	attributes?.find((item) => item.Name === name)?.Value;

/**
 * Resolves the confirmed native user that owns this verified email alias.
 * AdminGetUser looks up by username or alias; a ListUsers miss cannot prove
 * the alias is free.
 */
const findNativeUsernameByEmailAlias = async (userPoolId, email) => {
	let user;
	try {
		user = await client.send(
			new AdminGetUserCommand({
				UserPoolId: userPoolId,
				Username: email,
			}),
		);
	} catch (error) {
		if (error.name === 'UserNotFoundException') return null;
		throw error;
	}

	if (
		user.UserStatus === 'EXTERNAL_PROVIDER' ||
		user.UserStatus === 'UNCONFIRMED' ||
		attr(user.UserAttributes, 'email_verified') !== 'true'
	) {
		return null;
	}
	return user.Username ?? null;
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
const resolveDestinationUsername = async (userPoolId, email, name) => {
	const existing = await findNativeUsernameByEmailAlias(userPoolId, email);
	if (existing) return existing;

	try {
		return await createNativeUser(userPoolId, email, name);
	} catch (error) {
		if (error.name !== 'AliasExistsException') throw error;
		const raced = await findNativeUsernameByEmailAlias(userPoolId, email);
		if (!raced) throw error;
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
