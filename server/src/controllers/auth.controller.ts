import { getCognitoGoogleConfig } from "#config/env.ts";
import logger from "#config/logger.ts";
import { sendWelcomeEmail } from "#services/email.service.ts";
import * as authService from "#src/services/auth.service.ts";
import * as cognitoService from "#services/cognito.service.ts";
import { isFederatedUsername } from "#services/cognito.service.ts";
import * as userService from "#services/user.service.ts";
import { cookies } from "#utils/cookies.ts";
import { NextFunction, Request, Response } from "express";
import validator from "validator";

const CHALLENGE_COOKIE = "auth_challenge";
const CHALLENGE_MAX_AGE_MS = 3 * 60 * 1000;

const OAUTH_COOKIE = "oauth_state";
const OAUTH_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;

// Caps restarts of one sign-in (link race or legacy migration) so the
// callback can never loop. The count is stored with the OAuth state.
const MAX_RETRIES = 2;

// Lax (not strict) so the cookie survives the cross-site redirect back from
// Cognito.
const oauthCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: OAUTH_COOKIE_MAX_AGE_MS,
});

const sendWelcomeIfNew = (isNew: boolean, email: string, name: string) => {
  if (!isNew) return;
  // Fire-and-forget: a mail failure must not block sign-in.
  sendWelcomeEmail(email, validator.unescape(name)).catch(() => {});
};

const respondWithSession = (
  res: Response,
  session: {
    user: { userId: string; name: string; email: string; role: string };
    isNew: boolean;
    token: string;
  },
) => {
  // Drop any pending NEW_PASSWORD_REQUIRED challenge. Cognito does not
  // invalidate that Session when another account signs in here, and a stale
  // submit would both change the challenged account's password and replace
  // this session's token cookie.
  cookies.clear(res, CHALLENGE_COOKIE);
  cookies.set(res, "token", session.token);
  sendWelcomeIfNew(session.isNew, session.user.email, session.user.name);
  return res.status(200).json({
    message: "Signed in successfully",
    data: {
      userId: session.user.userId,
      name: session.user.name,
      email: session.user.email,
      role: session.user.role,
    },
  });
};

export const signup = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { name, email, password } = req.body as {
      name: string;
      email: string;
      password: string;
    };
    const { username } = await authService.registerUser({
      name: validator.escape(validator.trim(name)),
      email,
      password,
    });
    return res.status(201).json({
      message: "Check your email for a confirmation code",
      data: { email, username, needsConfirmation: true },
    });
  } catch (error) {
    next(error);
  }
};

export const confirmSignup = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, username, code } = req.body as {
      email: string;
      username: string;
      code: string;
    };
    const { user, isNew } = await authService.confirmRegistration({
      email,
      username,
      code,
    });
    sendWelcomeIfNew(isNew, user.email, user.name);
    return res.status(200).json({
      message: "Email confirmed. You can sign in now.",
    });
  } catch (error) {
    next(error);
  }
};

export const resendSignup = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, username } = req.body as {
      email: string;
      username: string;
    };
    await authService.resendRegistrationCode({ email, username });
    return res.status(200).json({
      message: "A new confirmation code was sent if the account is pending.",
    });
  } catch (error) {
    next(error);
  }
};

export const signin = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const result = await authService.signInWithPassword({ email, password });

    if (result.status === "new_password_required") {
      cookies.set(
        res,
        CHALLENGE_COOKIE,
        JSON.stringify({
          email,
          username: result.username,
          session: result.session,
        }),
        { maxAge: CHALLENGE_MAX_AGE_MS },
      );
      return res.status(409).json({
        message: "You must set a new password to continue.",
        challenge: "NEW_PASSWORD_REQUIRED",
      });
    }

    logger.info(`User signed in successfully: ${result.user.email}`);
    return respondWithSession(res, result);
  } catch (error) {
    next(error);
  }
};

export const newPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const raw = cookies.get(req, CHALLENGE_COOKIE);
    const pending = raw
      ? (JSON.parse(raw) as {
          email?: string;
          username?: string;
          session?: string;
        })
      : null;
    // `email` covers challenge cookies issued before `username` was stored.
    const username = pending?.username ?? pending?.email;
    if (!username || !pending?.session) {
      return res.status(400).json({
        message: "No pending password change. Please sign in again.",
      });
    }

    const { password } = req.body as { password: string };
    const session = await authService.completeNewPassword({
      username,
      session: pending.session,
      password,
    });
    cookies.clear(res, CHALLENGE_COOKIE);
    return respondWithSession(res, session);
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email } = req.body as { email: string };
    await authService.requestPasswordReset(email);
    return res.status(200).json({
      message: "If an account exists for this email, a reset code was sent.",
    });
  } catch (error) {
    next(error);
  }
};

export const confirmForgotPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { email, code, password } = req.body as {
      email: string;
      code: string;
      password: string;
    };
    await authService.confirmPasswordReset({ email, code, password });
    return res.status(200).json({
      message: "Password updated. You can sign in now.",
    });
  } catch (error) {
    next(error);
  }
};

// The retry count lives in the state cookie so it shares that cookie's
// lifetime and a fresh sign-in (`googleStart`) always begins at zero.
const redirectToGoogle = (res: Response, retries = 0) => {
  const { url, state, verifier } = cognitoService.buildGoogleAuthorizeUrl();
  res.cookie(
    OAUTH_COOKIE,
    JSON.stringify({ state, verifier, retries }),
    oauthCookieOptions(),
  );
  return res.redirect(url);
};

export const googleStart = (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    return redirectToGoogle(res);
  } catch (error) {
    next(error);
  }
};

/**
 * Cognito can fail the first sign-in that links a Google identity with
 * "Already found an entry for username Google_...". An immediate retry
 * succeeds because the link already exists.
 */
const isLinkRaceError = (description?: string) =>
  Boolean(description?.toLowerCase().includes("already found an entry"));

export const googleCallback = async (req: Request, res: Response) => {
  let clientUrl: string;
  try {
    clientUrl = getCognitoGoogleConfig().clientUrl;
  } catch (error) {
    logger.error("Google sign-in is not configured", error);
    return res.status(500).json({ message: "Google sign-in unavailable" });
  }

  const fail = () => res.redirect(`${clientUrl}/login?error=google_failed`);

  try {
    const { code, state, error, error_description } = req.query as Record<
      string,
      string
    >;
    const raw = req.cookies?.[OAUTH_COOKIE] as string | undefined;

    const saved = raw
      ? (JSON.parse(raw) as {
          state?: string;
          verifier?: string;
          retries?: number;
        })
      : null;
    const savedRetries = saved?.retries;
    const retries =
      typeof savedRetries === "number" &&
      Number.isInteger(savedRetries) &&
      savedRetries > 0
        ? savedRetries
        : 0;

    // Link-race retry only when the callback state matches the pending
    // OAuth cookie. If Cognito omits state, require a fresh sign-in.
    if (error && isLinkRaceError(error_description) && retries < MAX_RETRIES) {
      if (!saved?.state || !state || saved.state !== state) {
        res.clearCookie(OAUTH_COOKIE, oauthCookieOptions());
        return fail();
      }
      res.clearCookie(OAUTH_COOKIE, oauthCookieOptions());
      return redirectToGoogle(res, retries + 1);
    }

    res.clearCookie(OAUTH_COOKIE, oauthCookieOptions());
    if (error || !code || !state || !saved) return fail();

    if (!saved.verifier || saved.state !== state) return fail();

    const profile = await cognitoService.exchangeCodeForProfile(
      code,
      saved.verifier,
    );
    const name = validator.escape(validator.trim(profile.name));

    // A `Google_<sub>` profile means this identity is not linked to a native
    // user yet (a sign-in from before linking existed). Remove it and sign in
    // again so the Pre sign-up Lambda links it. Restarts are capped.
    if (isFederatedUsername(profile.username)) {
      // Without the Lambda the identity could never be linked again, so
      // keep the legacy sign-in instead of deleting the profile.
      const canLink =
        retries < MAX_RETRIES &&
        Boolean(profile.username) &&
        (await cognitoService.isPreSignUpTriggerConfigured());
      if (canLink && profile.username) {
        await authService.prepareLegacyGoogleMigration({
          sub: profile.sub,
          username: profile.username,
          email: profile.email,
        });
        return redirectToGoogle(res, retries + 1);
      }
      logger.warn(
        "Google profile is not linked and cannot be migrated yet; signing in with the legacy profile",
      );
    }
    const session = await authService.syncCognitoUser({
      sub: profile.sub,
      email: profile.email,
      name,
    });

    // Same reason as respondWithSession: Google sign-in must not leave a
    // prior password challenge cookie usable against another account.
    cookies.clear(res, CHALLENGE_COOKIE);
    cookies.set(res, "token", session.token);
    sendWelcomeIfNew(session.isNew, session.user.email, session.user.name);
    return res.redirect(`${clientUrl}/dashboard`);
  } catch (err) {
    logger.error("Google sign-in failed", err);
    return fail();
  }
};

export const signout = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    cookies.clear(res, "token");
    logger.info("User signed out successfully");
    return res.status(200).json({ message: "Signed out successfully" });
  } catch (error) {
    logger.error("Signout error", error);
    next(error);
  }
};

export const me = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = (req.user as any)?.id as string;

    if (!id) {
      return res.status(401).json({
        error: "Authentication required",
        message: "Invalid session",
      });
    }

    const user = await userService.getCurrentUser(id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({ data: user });
  } catch (error) {
    next(error);
  }
};

export const setInitialPassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = (req.user as { id?: string })?.id;
    if (!userId) {
      return res.status(401).json({
        error: "Authentication required",
        message: "Invalid session",
      });
    }
    const { newPassword } = req.body as { newPassword: string };
    await authService.setInitialPassword({ userId, newPassword });
    return res.status(200).json({ message: "Password set successfully" });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const userId = (req.user as { id?: string })?.id;
    if (!userId) {
      return res.status(401).json({
        error: "Authentication required",
        message: "Invalid session",
      });
    }
    const { oldPassword, newPassword } = req.body as {
      oldPassword: string;
      newPassword: string;
    };
    await authService.changePassword({ userId, oldPassword, newPassword });
    return res.status(200).json({ message: "Password updated successfully" });
  } catch (error) {
    next(error);
  }
};
