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
 * Every identity created through Cognito starts as a regular user. The
 * Cognito `custom:role` attribute is never trusted for authorization because
 * pool sign-up can be called directly with the public client ID. Admins are
 * provisioned directly in the database.
 */
const DEFAULT_ROLE = "user";

const isUniqueConstraintError = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002";

export interface SyncedUser {
  user: { userId: string; name: string; email: string; role: string };
  isNew: boolean;
  token: string;
}

/**
 * Links a verified Cognito identity (password or Google) to a Prisma user.
 * Lookup order: cognitoSub, then email (legacy rows, including normalized
 * gmail addresses), then create. Creating a row gives it an unusable bcrypt
 * hash because the `password` column is required. Existing rows keep their
 * stored role (only `cognitoSub` is written when linking).
 */
export const syncCognitoUser = async ({
  sub,
  email,
  name,
}: {
  sub: string;
  email: string;
  name: string;
}): Promise<SyncedUser> => {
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
        throw new AppError("Email is already linked to another account", 409);
      }
      user = await prisma.users.update({
        where: { userId: byEmail.userId },
        data: { cognitoSub: sub },
        select: userSelect,
      });
    } else {
      const password = await hashPassword(randomBytes(32).toString("hex"));
      try {
        user = await prisma.users.create({
          data: {
            email,
            name,
            password,
            role: DEFAULT_ROLE,
            cognitoSub: sub,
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

  const token = jwtToken.sign({
    id: user.userId,
    email: user.email,
    role: user.role,
  });
  return { user, isNew, token };
};

/** Starts email/password sign-up. The Prisma row is created on confirmation. */
export const registerUser = async ({
  name,
  email,
  password,
}: {
  name: string;
  email: string;
  password: string;
}) => {
  const { username } = await cognitoService.signUpUser({
    name,
    email,
    password,
  });
  logger.info(`Sign-up started for ${email}`);
  // Needed to confirm: the email alias is inactive until confirmation.
  return { username };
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

export const confirmPasswordReset = (input: {
  email: string;
  code: string;
  password: string;
}) => cognitoService.confirmPasswordReset(input);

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
    select: { email: true, cognitoSub: true },
  });
  if (!user) {
    throw new AppError("User not found", 404);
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
