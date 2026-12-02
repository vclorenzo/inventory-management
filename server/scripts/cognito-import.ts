/**
 * One-time import of existing Prisma users into the Cognito user pool.
 *
 * For each Prisma user without a cognitoSub:
 *   - if a Cognito user with that email already exists (e.g. Google), link it
 *     (a user this script created earlier but left without a password gets
 *     its password setup finished first). A federated profile such as Google
 *     (EXTERNAL_PROVIDER) cannot hold a password, so it is left untouched and
 *     a native user is created for the same Prisma row instead;
 *   - otherwise create the Cognito user with a random permanent password.
 * No emails are sent. Users set their own password through the Forgot
 * password page.
 *
 * Usage (from server/):
 *   npx tsx scripts/cognito-import.ts --dry-run   # report only, no writes
 *   npx tsx scripts/cognito-import.ts             # perform the import
 */
import '#config/env.ts';
import { getCognitoConfig } from '#config/env.ts';
import { getCognitoClient } from '#services/cognito.service.ts';
import {
	AdminCreateUserCommand,
	AdminGetUserCommand,
	AdminSetUserPasswordCommand,
	AdminUpdateUserAttributesCommand,
	type AttributeType,
} from '@aws-sdk/client-cognito-identity-provider';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'crypto';

const prisma = new PrismaClient();
const dryRun = process.argv.includes('--dry-run');

const config = getCognitoConfig();
const client = getCognitoClient();

// Satisfies the pool policy: 8+ chars with upper, lower, digit and symbol.
const randomPermanentPassword = () =>
	`${randomBytes(24).toString('base64url')}Aa1!`;

const setRandomPermanentPassword = (username: string) =>
	client.send(
		new AdminSetUserPasswordCommand({
			UserPoolId: config.userPoolId,
			Username: username,
			Password: randomPermanentPassword(),
			Permanent: true,
		}),
	);

/** ForgotPassword requires a verified email; linked/existing rows may lack it. */
const ensureEmailVerified = (username: string, attributes?: AttributeType[]) => {
	const verified =
		attributes?.find((attribute) => attribute.Name === 'email_verified')
			?.Value === 'true';
	if (verified) return Promise.resolve();
	return client.send(
		new AdminUpdateUserAttributesCommand({
			UserPoolId: config.userPoolId,
			Username: username,
			UserAttributes: [{ Name: 'email_verified', Value: 'true' }],
		}),
	);
};

const subOf = (attributes?: AttributeType[]) =>
	attributes?.find((attribute) => attribute.Name === 'sub')?.Value;

/**
 * Writes cognitoSub only when the row is still unlinked or already points at
 * this subject. Sign-in can link a different subject while import runs; that
 * must not be overwritten. Returns false when another subject won the race.
 */
const linkCognitoSub = async (userId: string, sub: string) => {
	const result = await prisma.users.updateMany({
		where: {
			userId,
			OR: [{ cognitoSub: null }, { cognitoSub: sub }],
		},
		data: { cognitoSub: sub },
	});
	return result.count > 0;
};

const findCognitoUser = async (email: string) => {
	try {
		return await client.send(
			new AdminGetUserCommand({
				UserPoolId: config.userPoolId,
				Username: email,
			}),
		);
	} catch (error) {
		if ((error as { name?: string }).name === 'UserNotFoundException') {
			return null;
		}
		throw error;
	}
};

async function main() {
	const users = await prisma.users.findMany({
		select: { userId: true, name: true, email: true, cognitoSub: true },
	});

	const counts = {
		total: users.length,
		alreadyLinked: 0,
		linkedExisting: 0,
		wouldLinkExisting: 0,
		resumedSetup: 0,
		federatedKept: 0,
		created: 0,
		wouldCreate: 0,
		needsIdentityMigration: 0,
		failed: 0,
	};

	for (const user of users) {
		if (user.cognitoSub) {
			counts.alreadyLinked += 1;
			continue;
		}

		try {
			// Look up the user this script would create (Username is the Prisma
			// userId) first, so reruns find it even while the email alias
			// resolves to a federated profile.
			const found =
				(await findCognitoUser(user.userId)) ??
				(await findCognitoUser(user.email));

			// A federated profile (EXTERNAL_PROVIDER, e.g. Google) cannot hold a
			// password, so linking its sub would not give this legacy password
			// user a native sign-in. Leave that profile untouched and create a
			// native user for the same Prisma row below instead.
			const isFederatedProfile =
				found?.UserStatus === 'EXTERNAL_PROVIDER' &&
				found.Username !== user.userId;
			if (isFederatedProfile) {
				counts.federatedKept += 1;
				console.log(
					`keeping federated profile, creating native user: ${user.email}`,
				);
			}

			const existing = isFederatedProfile ? null : found;
			if (existing) {
				// A previous run may have created this user (Username is the
				// Prisma userId) and stopped before setting the password. Such
				// a user is stuck in FORCE_CHANGE_PASSWORD with no way in, so
				// finish setup first. Other Cognito users are never touched.
				const ownedByImport = existing.Username === user.userId;
				const needsPasswordSetup =
					ownedByImport &&
					existing.UserStatus === 'FORCE_CHANGE_PASSWORD';
				if (needsPasswordSetup) {
					if (!dryRun) {
						await setRandomPermanentPassword(user.userId);
					}
					counts.resumedSetup += 1;
					console.log(
						`${dryRun ? 'would finish' : 'finished'} password setup: ${user.email}`,
					);
				}

				if (dryRun) {
					counts.wouldLinkExisting += 1;
					console.log(`would link existing Cognito user: ${user.email}`);
					continue;
				}

				// Import-created natives must be able to use Forgot password.
				if (ownedByImport) {
					await ensureEmailVerified(
						user.userId,
						existing.UserAttributes,
					);
				}

				const sub = subOf(existing.UserAttributes);
				if (sub && !(await linkCognitoSub(user.userId, sub))) {
					throw new Error(
						'already linked to a different Cognito subject',
					);
				}
				counts.linkedExisting += 1;
				console.log(`linked existing Cognito user: ${user.email}`);
				continue;
			}

			if (dryRun) {
				counts.wouldCreate += 1;
				console.log(`would create Cognito user: ${user.email}`);
				continue;
			}

			// Username is the Prisma userId; email is the alias for sign-in.
			// Password is assigned before linking cognitoSub so a failed
			// password step never marks the row imported, and a retry can
			// resume the retained FORCE_CHANGE_PASSWORD user by userId.
			let created;
			try {
				created = await client.send(
					new AdminCreateUserCommand({
						UserPoolId: config.userPoolId,
						Username: user.userId,
						MessageAction: 'SUPPRESS',
						UserAttributes: [
							{ Name: 'email', Value: user.email },
							{ Name: 'email_verified', Value: 'true' },
							{ Name: 'name', Value: user.name },
						],
					}),
				);
			} catch (error) {
				const name = (error as { name?: string }).name;
				// Another user already owns this verified email alias. Rerunning
				// cannot resolve it and alias transfer is deliberately not
				// enabled, so this row needs an explicit identity migration.
				if (name === 'AliasExistsException') {
					counts.needsIdentityMigration += 1;
					console.error(
						`needs identity migration (email alias already in use): ${user.email}`,
					);
					continue;
				}
				// Prior create kept the userId account but password assignment
				// failed; finish password then link without creating again.
				if (name === 'UsernameExistsException') {
					const retained = await findCognitoUser(user.userId);
					if (retained?.UserStatus !== 'FORCE_CHANGE_PASSWORD') {
						throw error;
					}
					await setRandomPermanentPassword(user.userId);
					// Import-created natives must be able to use Forgot password.
					await ensureEmailVerified(
						user.userId,
						retained.UserAttributes,
					);
					const sub = subOf(retained.UserAttributes);
					if (sub && !(await linkCognitoSub(user.userId, sub))) {
						throw new Error(
							'already linked to a different Cognito subject',
						);
					}
					counts.resumedSetup += 1;
					counts.created += 1;
					console.log(
						`resumed password setup and created Cognito user: ${user.email}`,
					);
					continue;
				}
				throw error;
			}

			await setRandomPermanentPassword(user.userId);

			const sub = subOf(created.User?.Attributes);
			if (sub && !(await linkCognitoSub(user.userId, sub))) {
				throw new Error(
					'already linked to a different Cognito subject',
				);
			}
			counts.created += 1;
			console.log(`created Cognito user: ${user.email}`);
		} catch (error) {
			counts.failed += 1;
			console.error(`failed for ${user.email}:`, (error as Error).message);
		}
	}

	console.log(dryRun ? 'DRY RUN summary:' : 'Import summary:', counts);

	// Report every row first, then signal partial failure to the caller (CI).
	// Unresolved alias conflicts also fail the run: they are not imported.
	if (counts.failed > 0 || counts.needsIdentityMigration > 0) {
		process.exitCode = 1;
	}
}

main()
	.catch((error) => {
		console.error(error);
		process.exitCode = 1;
	})
	.finally(() => prisma.$disconnect());
