import logger from "#config/logger.ts";
import { AppError } from "#error/AppError.ts";
import * as cognitoService from "#services/cognito.service.ts";
import { jwtToken } from "#src/utils/jwt.ts";
import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import { randomBytes } from "crypto";
import validator from "validator";

const prisma = new PrismaClient();

const userSelect = {
  userId: true,
  name: true,
  email: true,
  role: true,
  passwordSetAt: true,
} as const;

export const hashPassword = async (password: string) => {
  try {
    return await bcrypt.hash(password, 10);
  } catch (error) {
    logger.error(`Error hashing the password ${error}`);
    throw new AppError("Error hashing");
  }
};

/**
 * Fallback when no role was chosen (Google / legacy sync). Email sign-up
 * stores the selected role on Cognito `custom:role` and applies it when the
 * Prisma row is created on confirmation. Existing linked rows keep their
 * stored role.
 */
const DEFAULT_ROLE = "user";

const normalizeRole = (role?: string) =>
  role === "admin" || role === "user" ? role : DEFAULT_ROLE;

const isUniqueConstraintError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";

export interface SyncedUser {
  user: {
    userId: string;
    name: string;
    email: string;
    role: string;
    passwordSetAt: Date | null;
  };
  isNew: boolean;
  token: string;
}

/**
 * Links a verified Cognito identity (password or Google) to a Prisma user.
 * Lookup order: cognitoSub, then email (legacy rows, including normalized
 * gmail addresses), then create. Creating a row gives it an unusable bcrypt
 * hash because the `password` column is required. Existing rows keep their
 * stored role (only `cognitoSub` is written when linking).
 *
 * `passwordSet` must be true for sign-ins that proved knowledge of a Cognito
 * password; it stamps `passwordSetAt`. Google sign-ins leave it untouched, so
 * accounts created through Google still see the "set password" screen.
 */
export const syncCognitoUser = async ({
  sub,
  email,
  name,
  passwordSet = false,
  role,
}: {
  sub: string;
  email: string;
  name: string;
  passwordSet?: boolean;
  role?: string;
}): Promise<SyncedUser> => {
  const initialRole = normalizeRole(role);
  let user = await prisma.users.findUnique({
    where: { cognitoSub: sub },
    select: userSelect,
  });
  let isNew = false;

  if (!user) {
    const normalized = validator.normalizeEmail(email) || email;
    const byEmail = await prisma.users.findFirst({
      where: { email: { in: [email, normalized] } },
      select: { ...userSelect, cognitoSub: true },
    });

    if (byEmail) {
      if (byEmail.cognitoSub && byEmail.cognitoSub !== sub) {
        // Re-point only when the stored subject is still a live unlinked
        // Google_ profile. Missing Cognito users are not enough: migration
        // clears cognitoSub explicitly before/while deleting that profile.
        const staleFederated = await isFederatedSub(byEmail.cognitoSub);
        if (!staleFederated) {
          throw new AppError(
            "Email is already linked to another account",
            409,
          );
        }
      }
      // Require the cognitoSub we observed so a concurrent link cannot be
      // overwritten by this stale read. If nothing matched, reload and
      // continue only when the row already points at this subject.
      const linked = await prisma.users.updateMany({
        where: {
          userId: byEmail.userId,
          cognitoSub: byEmail.cognitoSub,
        },
        data: { cognitoSub: sub },
      });
      const current = await prisma.users.findUnique({
        where: { userId: byEmail.userId },
        select: { ...userSelect, cognitoSub: true },
      });
      if (!current) {
        throw new AppError(
          "Email is already linked to another account",
          409,
        );
      }
      if (linked.count === 0 && current.cognitoSub !== sub) {
        throw new AppError(
          "Email is already linked to another account",
          409,
        );
      }
      user = {
        userId: current.userId,
        name: current.name,
        email: current.email,
        role: current.role,
        passwordSetAt: current.passwordSetAt,
      };
    } else {
      const password = await hashPassword(randomBytes(32).toString("hex"));
      try {
        user = await prisma.users.create({
          data: {
            email,
            name,
            password,
            role: initialRole,
            cognitoSub: sub,
            passwordSetAt: passwordSet ? new Date() : null,
            profile: { create: {} },
          },
          select: userSelect,
        });
        isNew = true;
        logger.info(`User ${user.email} created via Cognito`);
      } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        // A concurrent request for the same identity may have created the
        // row first. Continue only if that row belongs to this subject; an
        // email conflict with any other row is a real 409.
        user = await prisma.users.findUnique({
          where: { cognitoSub: sub },
          select: userSelect,
        });
        if (!user) {
          throw new AppError(
            "Email is already linked to another account",
            409,
          );
        }
      }
    }
  }

  if (passwordSet && !user.passwordSetAt) {
    user = await prisma.users.update({
      where: { userId: user.userId },
      data: { passwordSetAt: new Date() },
      select: userSelect,
    });
  }

  const token = jwtToken.sign({
    id: user.userId,
    email: user.email,
    role: user.role,
  });
  return { user, isNew, token };
};

/**
 * True when `sub` belongs to an unlinked federated `Google_` profile.
 * A missing Cognito user is not treated as federated: native deletes and
 * empty ListUsers results also 404, so migration must record state (clear
 * cognitoSub) instead of relying on this branch to reassign the row.
 */
const isFederatedSub = async (sub: string) => {
  try {
    const username = await cognitoService.findUsernameBySub(sub);
    return cognitoService.isFederatedUsername(username);
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 404) return false;
    throw error;
  }
};

/**
 * Upgrades a legacy Google sign-in (an unlinked `Google_<sub>` profile) so the
 * next Google sign-in is linked to a native user by the Pre sign-up Lambda.
 * Deletes the federated profile, detaches it from the Prisma row, and resets
 * `passwordSetAt` only when no native Cognito user exists for the email
 * (otherwise the user already has a password).
 */
export const prepareLegacyGoogleMigration = async ({
  sub,
  username,
  email,
}: {
  sub: string;
  username: string;
  email: string;
}) => {
  const hasNative = await cognitoService.hasNativeUserWithEmail(email);
  // Clear the federated subject first so a later Google sign-in does not
  // need a Cognito 404 to prove migration (native deletes also 404).
  await prisma.users.updateMany({
    where: { cognitoSub: sub },
    data: {
      cognitoSub: null,
      ...(hasNative ? {} : { passwordSetAt: null }),
    },
  });
  await cognitoService.deleteFederatedUser(username);
  logger.info(`Legacy Google profile migrated for ${email}`);
};

/**
 * Handles an unlinked `Google_*` Cognito profile during OAuth callback.
 *
 * - If a native password user already owns the email: delete the federated
 *   profile, AdminLinkProviderForUser onto that native user, then the caller
 *   should restart Google sign-in (works even when Pre sign-up is not attached).
 * - Else if Pre sign-up is configured: delete the federated profile and let
 *   the Lambda create/link a native user on the next sign-in.
 * - Else: keep the legacy federated sign-in (caller continues with this profile).
 */
export const resolveUnlinkedGoogleSignIn = async ({
  federatedSub,
  federatedUsername,
  email,
  hd,
}: {
  federatedSub: string;
  federatedUsername: string;
  email: string;
  /** Google Workspace hosted domain from the ID token, when present. */
  hd?: string;
}): Promise<"retry" | "legacy"> => {
  if (!cognitoService.isFederatedUsername(federatedUsername)) {
    return "legacy";
  }

  const googleSubject = federatedUsername.slice(
    federatedUsername.indexOf("_") + 1,
  );
  if (!googleSubject) return "legacy";

  const nativeUsername =
    await cognitoService.findNativeUsernameByEmail(email);

  if (nativeUsername) {
    // email_verified alone is not enough for non-Gmail Google accounts:
    // Google may no longer control that third-party inbox. Auto-link only
    // when Google is authoritative (Gmail or Workspace hd).
    if (!cognitoService.isGoogleAuthoritativeEmail(email, hd)) {
      throw new AppError(
        "Google sign-in cannot be linked to this account automatically. Sign in with your email and password instead.",
        403,
      );
    }
    // Clear the federated subject and delete the Google profile before
    // verifying the native email. The federated user holds the verified
    // alias; AdminUpdateUserAttributes would transfer or conflict with it,
    // and AdminLinkProviderForUser also requires the profile gone. If link
    // fails after delete, the next Google sign-in recreates the federated
    // profile (and its alias) so this flow can retry.
    await prisma.users.updateMany({
      where: { cognitoSub: federatedSub },
      data: { cognitoSub: null },
    });
    await cognitoService.deleteFederatedUser(federatedUsername);
    await cognitoService.ensureEmailVerified(nativeUsername);
    await cognitoService.linkGoogleIdentity(nativeUsername, googleSubject);
    logger.info(
      `Linked Google identity to existing native user for ${email}`,
    );
    return "retry";
  }

  if (await cognitoService.isPreSignUpTriggerConfigured()) {
    await prepareLegacyGoogleMigration({
      sub: federatedSub,
      username: federatedUsername,
      email,
    });
    return "retry";
  }

  logger.warn(
    "Google profile is not linked and cannot be migrated yet; signing in with the legacy profile",
  );
  return "legacy";
};

/** Starts email/password sign-up. The Prisma row is created on confirmation. */
export const registerUser = async ({
  name,
  email,
  password,
  role,
}: {
  name: string;
  email: string;
  password: string;
  role: "user" | "admin";
}) => {
  const { username } = await cognitoService.signUpUser({
    name,
    email,
    password,
    role,
  });
  logger.info(`Sign-up started for ${email} as ${role}`);
  // Needed to confirm: the email alias is inactive until confirmation.
  return { username };
};

export const resendRegistrationCode = async ({
  email,
  username,
}: {
  email: string;
  username: string;
}) => {
  const profile = await cognitoService.getCognitoUser(username);
  if (profile.email.toLowerCase() !== email.toLowerCase()) {
    throw new AppError("Invalid confirmation request", 400);
  }
  await cognitoService.resendSignUpCode(username);
  logger.info(`Sign-up confirmation code resent for ${email}`);
};

export const confirmRegistration = async ({
  email,
  username,
  code,
}: {
  email: string;
  username: string;
  code: string;
}) => {
  await cognitoService.confirmSignUp(username, code);
  const profile = await cognitoService.getCognitoUser(username);
  if (profile.email.toLowerCase() !== email.toLowerCase()) {
    throw new AppError("Invalid confirmation request", 400);
  }
  // The email is bound to an application row, so ownership must be proven.
  if (!profile.emailVerified) {
    throw new AppError("Email address is not verified", 403);
  }
  return syncCognitoUser({
    sub: profile.sub,
    email: profile.email,
    name: profile.name,
    passwordSet: true,
    role: profile.role,
  });
};

const signInFromIdToken = async (idToken: string) => {
  const claims = await cognitoService.verifyIdToken(idToken);
  if (!claims.email) throw new AppError("Invalid credentials", 401);
  // Admin-created or attribute-updated users can carry an unverified email;
  // never link or create an application row from one.
  const verified =
    claims.email_verified === true || claims.email_verified === "true";
  if (!verified) throw new AppError("Email address is not verified", 403);
  return syncCognitoUser({
    sub: claims.sub,
    email: claims.email,
    name: claims.name ?? claims.email.split("@")[0],
    // Only password flows reach here, so the user has a Cognito password.
    passwordSet: true,
  });
};

export type SignInOutcome =
  | ({ status: "signed_in" } & SyncedUser)
  | { status: "new_password_required"; session: string; username: string };

export const signInWithPassword = async ({
  email,
  password,
}: {
  email: string;
  password: string;
}): Promise<SignInOutcome> => {
  const result = await cognitoService.signInWithPassword(email, password);
  if (result.status === "new_password_required") return result;
  const synced = await signInFromIdToken(result.idToken);
  return { status: "signed_in", ...synced };
};

export const completeNewPassword = async ({
  username,
  session,
  password,
}: {
  username: string;
  session: string;
  password: string;
}) => {
  const idToken = await cognitoService.respondToNewPassword({
    username,
    session,
    password,
  });
  return signInFromIdToken(idToken);
};

export const requestPasswordReset = (email: string) =>
  cognitoService.requestPasswordReset(email);

export const confirmPasswordReset = async (input: {
  email: string;
  code: string;
  password: string;
}) => {
  // Same native username resolution as the ForgotPassword request so the
  // confirmation (and subject lookup) do not hit a Google alias instead.
  const username = await cognitoService.confirmPasswordReset(input);

  // Cognito already has the password. Stamp passwordSetAt for that subject so
  // /me and set-initial-password do not treat it as unset.
  let sub: string;
  try {
    const profile = await cognitoService.getCognitoUser(username);
    if (profile.email.toLowerCase() !== input.email.toLowerCase()) {
      throw new AppError("Invalid password reset request", 400);
    }
    sub = profile.sub;
  } catch (error) {
    if (error instanceof AppError && error.statusCode < 500) throw error;
    logger.error(
      `Password reset succeeded but subject lookup failed for ${input.email}`,
      error,
    );
    throw new AppError(
      "Password was reset but we could not update your account. Please sign in with your new password.",
      502,
    );
  }

  try {
    await prisma.users.updateMany({
      where: { cognitoSub: sub },
      data: { passwordSetAt: new Date() },
    });
  } catch (error) {
    logger.error(
      `Password reset succeeded but passwordSetAt update failed for ${input.email}`,
      error,
    );
    throw new AppError(
      "Password was reset but we could not update your account. Please sign in with your new password.",
      502,
    );
  }
};

export const changePassword = async ({
  userId,
  oldPassword,
  newPassword,
}: {
  userId: string;
  oldPassword: string;
  newPassword: string;
}) => {
  if (oldPassword === newPassword) {
    throw new AppError(
      "New password must be different from your current password",
      400,
    );
  }
  const user = await prisma.users.findUnique({
    where: { userId },
    select: { email: true, cognitoSub: true, passwordSetAt: true },
  });
  if (!user) {
    throw new AppError("User not found", 404);
  }
  if (!user.passwordSetAt) {
    throw new AppError("Set your password first.", 409);
  }
  if (!user.cognitoSub) {
    throw new AppError(
      "Account is not linked to a sign-in identity. Please sign in again.",
      409,
    );
  }
  const username = await cognitoService.findUsernameBySub(user.cognitoSub);
  try {
    await cognitoService.changePassword({
      username,
      expectedSub: user.cognitoSub,
      oldPassword,
      newPassword,
    });
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 401) {
      throw new AppError("Current password is incorrect", 401);
    }
    throw error;
  }
  logger.info(`Password changed for user ${user.email}`);
};

/**
 * Records the native subject and password marker after a legacy Google
 * upgrade's Cognito steps have already succeeded.
 */
const recordLegacyPasswordMigration = async (userId: string, sub: string) => {
  await prisma.users.update({
    where: { userId },
    data: { cognitoSub: sub, passwordSetAt: new Date() },
  });
};

/**
 * Turns an unlinked `Google_<sub>` profile into a native Cognito user that
 * has the chosen password, then links the Google identity to it with
 * AdminLinkProviderForUser. Afterwards Google sign-in and email/password
 * sign-in reach the same user. An existing confirmed native user for the
 * email is never reused or given a new password here (it is rejected first),
 * unless a prior attempt already created and linked that native user — then
 * only the Prisma subject/`passwordSetAt` write is finished.
 * Order matters: the federated profile is deleted (a Google identity can only
 * be linked while no profile exists for it), the native user is created, then
 * the link is made.
 */
const upgradeLegacyGoogleUser = async ({
  userId,
  email,
  name,
  federatedUsername,
  password,
}: {
  userId: string;
  email: string;
  name: string;
  federatedUsername: string;
  password: string;
}) => {
  const googleSub = federatedUsername.slice(federatedUsername.indexOf("_") + 1);
  if (!googleSub) throw new AppError("Account not found", 404);

  // A confirmed native user that already owns this email may hold a password
  // its owner chose, and a Google session does not prove knowledge of it.
  // Overwriting it here would silently replace that password, so stop before
  // anything is deleted; the reset-password flow proves ownership by code.
  // Exception: a prior upgrade attempt already wrote the password and linked
  // Google — Cognito is done, so only finish Prisma recording.
  const existingNative = await cognitoService.findNativeUsernameByEmail(email);
  if (existingNative) {
    if (await cognitoService.hasLinkedGoogleIdentity(existingNative)) {
      const native = await cognitoService.getCognitoUser(existingNative);
      await recordLegacyPasswordMigration(userId, native.sub);
      return;
    }
    // Incomplete createNativeUser (password assignment failed) is resumed
    // below via createNativeUser. Any other native account is left alone.
    if (!(await cognitoService.isForceChangePasswordUser(existingNative))) {
      throw new AppError(
        "An email and password account already exists for this email. Use Forgot password to set a new password.",
        409,
      );
    }
  }

  // The unlinked Google profile holds this email, so Cognito rejects a new
  // native user with "UsernameExists" until it is gone. It also has to be
  // gone before the Google identity can be linked. The Google identity is not
  // lost: signing in with Google recreates the profile, so a failure below
  // is recoverable by signing in again and retrying.
  await cognitoService.deleteFederatedUser(federatedUsername);
  // Record migration before further Cognito work so a deleted federated sub
  // left on the row is never mistaken for a stale native subject via 404.
  await prisma.users.update({
    where: { userId },
    data: { cognitoSub: null },
  });

  let nativeSub: string;
  try {
    const created = await cognitoService.createNativeUser({
      email,
      name,
      password,
    });
    await cognitoService.linkGoogleIdentity(created.username, googleSub);
    nativeSub = created.sub;
  } catch (error) {
    logger.error(`Upgrading Google account failed for ${email}`, error);
    if (error instanceof AppError && error.statusCode < 500) throw error;
    throw new AppError(
      "We couldn't finish setting up your account. Please sign in with Google again and retry.",
      502,
    );
  }

  // Persist migration state after Cognito password+link succeed. passwordSetAt
  // is written first so a later Google sign-in that only rebinds cognitoSub
  // still keeps the "password chosen" marker if the subject write fails.
  try {
    await prisma.users.update({
      where: { userId },
      data: { passwordSetAt: new Date() },
    });
    await prisma.users.update({
      where: { userId },
      data: { cognitoSub: nativeSub },
    });
  } catch (error) {
    logger.error(
      `Recording legacy Google upgrade failed for ${email}`,
      error,
    );
    throw new AppError(
      "We couldn't finish setting up your account. Please sign in with Google again and retry.",
      502,
    );
  }
};

/**
 * Lets a Google-created account choose its first password. Not usable once a
 * password exists; use `changePassword` (which verifies the old one) then.
 */
export const setInitialPassword = async ({
  userId,
  newPassword,
}: {
  userId: string;
  newPassword: string;
}) => {
  const user = await prisma.users.findUnique({
    where: { userId },
    select: {
      email: true,
      name: true,
      cognitoSub: true,
      passwordSetAt: true,
    },
  });
  if (!user) {
    throw new AppError("User not found", 404);
  }
  if (user.passwordSetAt) {
    throw new AppError(
      "A password is already set. Use change password instead.",
      409,
    );
  }
  if (!user.cognitoSub) {
    throw new AppError(
      "Account is not linked to a sign-in identity. Please sign in again.",
      409,
    );
  }
  let username: string;
  try {
    username = await cognitoService.findUsernameBySub(user.cognitoSub);
  } catch (error) {
    // The stored federated profile was deleted during an upgrade whose Prisma
    // write never finished. If Cognito already has the native+Google user,
    // only record the subject and passwordSetAt — do not write the password
    // again. Otherwise the user must sign in with Google to recreate state.
    if (error instanceof AppError && error.statusCode === 404) {
      const existingNative = await cognitoService.findNativeUsernameByEmail(
        user.email,
      );
      if (
        existingNative &&
        (await cognitoService.hasLinkedGoogleIdentity(existingNative))
      ) {
        const native = await cognitoService.getCognitoUser(existingNative);
        await recordLegacyPasswordMigration(userId, native.sub);
        logger.info(
          `Finished recording interrupted Google upgrade for ${user.email}`,
        );
        return;
      }
      throw new AppError(
        "Please sign in with Google again to finish setting up your account.",
        409,
      );
    }
    throw error;
  }

  if (cognitoService.isFederatedUsername(username)) {
    // Legacy Google sign-in: no native user or password exists yet.
    await upgradeLegacyGoogleUser({
      userId,
      email: user.email,
      name: validator.unescape(user.name),
      federatedUsername: username,
      password: newPassword,
    });
    logger.info(`Google account upgraded and password set for ${user.email}`);
    return;
  }

  // Claim the unset password before Cognito so a concurrent request cannot
  // also call setPermanentPassword and overwrite this one. Release only if
  // Cognito fails; a successful Cognito write keeps the claim as passwordSetAt.
  const claimTime = new Date();
  const claimed = await prisma.users.updateMany({
    where: { userId, passwordSetAt: null },
    data: { passwordSetAt: claimTime },
  });
  if (claimed.count === 0) {
    throw new AppError(
      "A password is already set. Use change password instead.",
      409,
    );
  }
  try {
    await cognitoService.setPermanentPassword(username, newPassword);
  } catch (error) {
    try {
      await prisma.users.updateMany({
        where: { userId, passwordSetAt: claimTime },
        data: { passwordSetAt: null },
      });
    } catch (releaseError) {
      logger.error(
        `Failed to release initial-password claim for ${user.email}`,
        releaseError,
      );
    }
    throw error;
  }
  logger.info(`Initial password set for user ${user.email}`);
};
