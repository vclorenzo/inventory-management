import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
export interface CognitoIdTokenClaims {
    sub: string;
    email?: string;
    email_verified?: boolean | string;
    name?: string;
    token_use?: string;
    'custom:role'?: string;
    'cognito:username'?: string;
}
export interface GoogleProfile {
    sub: string;
    email: string;
    name: string;
    /** Cognito username. `Google_<sub>` means the identity is not linked. */
    username?: string;
}
/**
 * Federated (unlinked) Google profiles are named `Google_<subject>`. Cognito
 * has returned this in different cases (for example `google_...`), so the
 * check ignores case.
 */
export declare const isFederatedUsername: (username?: string) => boolean;
export type PasswordSignInResult = {
    status: 'signed_in';
    idToken: string;
    accessToken: string;
} | {
    status: 'new_password_required';
    session: string;
    username: string;
};
/** Lazily created so the server boots without Cognito settings. */
export declare const getCognitoClient: () => CognitoIdentityProviderClient;
/** Verifies a Cognito ID token signature, issuer, audience and token_use. */
export declare const verifyIdToken: (idToken: string) => Promise<CognitoIdTokenClaims>;
/**
 * Creates an unconfirmed Cognito user. The username is a random UUID because
 * the pool uses email as an alias, which rejects email-formatted usernames.
 */
export declare const signUpUser: ({ email, name, password, }: {
    email: string;
    name: string;
    password: string;
}) => Promise<{
    sub: string | undefined;
    username: `${string}-${string}-${string}-${string}-${string}`;
}>;
export declare const confirmSignUp: (username: string, code: string) => Promise<void>;
/** Sends a new sign-up confirmation code for an unconfirmed username. */
export declare const resendSignUpCode: (username: string) => Promise<void>;
/** Reads the profile of a Cognito user, used to create the Prisma row. */
export declare const getCognitoUser: (username: string) => Promise<{
    sub: string;
    email: string;
    emailVerified: boolean;
    name: string;
}>;
/**
 * Resolves the Cognito username of the identity linked by `sub`. Needs the
 * `cognito-idp:ListUsers` permission on the user pool.
 */
export declare const findUsernameBySub: (sub: string) => Promise<string>;
/**
 * True when a confirmed native (non-federated) user owns this email. Needs
 * the `cognito-idp:ListUsers` permission.
 */
export declare const hasNativeUserWithEmail: (email: string) => Promise<boolean>;
/**
 * Username of a confirmed native (non-federated) user that owns this email,
 * or null. Follows PaginationToken because a page can hold only federated or
 * unconfirmed users while a native match sits on a later one. Needs the
 * `cognito-idp:ListUsers` permission.
 */
export declare const findNativeUsernameByEmail: (email: string) => Promise<string | null>;
/** True when this Cognito username is stuck awaiting a permanent password. */
export declare const isForceChangePasswordUser: (username: string) => Promise<boolean>;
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
export declare const createNativeUser: ({ email, name, password, }: {
    email: string;
    name: string;
    password: string;
}) => Promise<{
    username: string;
    sub: string;
}>;
/** True when this Cognito user has a linked Google identity. */
export declare const hasLinkedGoogleIdentity: (username: string) => Promise<boolean>;
/**
 * Links a Google identity to a native user with AdminLinkProviderForUser so
 * signing in with Google returns the native user. The federated profile for
 * `googleSub` must not exist, so delete it first. Needs
 * `cognito-idp:AdminLinkProviderForUser`.
 */
export declare const linkGoogleIdentity: (nativeUsername: string, googleSub: string) => Promise<void>;
/**
 * True when the pool has a Pre sign-up Lambda attached. The legacy Google
 * migration deletes a federated profile, which is only safe when that
 * Lambda will link the identity again. Needs `cognito-idp:DescribeUserPool`.
 */
export declare const isPreSignUpTriggerConfigured: () => Promise<boolean>;
/** Sets a permanent password without the old one (admin API). */
export declare const setPermanentPassword: (username: string, password: string) => Promise<void>;
/**
 * Deletes a federated `Google_<sub>` profile so the Pre sign-up Lambda can
 * link that Google identity to a native user on the next sign-in.
 */
export declare const deleteFederatedUser: (username: string) => Promise<void>;
/**
 * Removes the Cognito user for `sub` so they cannot sign in. Missing users
 * are treated as already removed (recovery after a prior partial delete).
 */
export declare const deleteUserBySub: (sub: string) => Promise<void>;
export declare const signInWithPassword: (email: string, password: string) => Promise<PasswordSignInResult>;
/** Completes the NEW_PASSWORD_REQUIRED challenge and returns an ID token. */
export declare const respondToNewPassword: ({ username, session, password, }: {
    username: string;
    session: string;
    password: string;
}) => Promise<string>;
/**
 * Starts a reset. Always resolves for unknown or unconfirmed accounts so the
 * endpoint cannot be used to discover which emails are registered.
 */
export declare const requestPasswordReset: (email: string) => Promise<void>;
export declare const confirmPasswordReset: ({ email, code, password, }: {
    email: string;
    code: string;
    password: string;
}) => Promise<void>;
/**
 * Verifies the old password through InitiateAuth, confirms the signed-in
 * identity is `expectedSub`, then changes the password.
 */
export declare const changePassword: ({ username, expectedSub, oldPassword, newPassword, }: {
    username: string;
    expectedSub: string;
    oldPassword: string;
    newPassword: string;
}) => Promise<void>;
/**
 * Builds the Cognito hosted-UI authorize URL that skips the Cognito login
 * page and goes straight to Google. Returns the values the caller must
 * remember (in a cookie) to validate the callback.
 */
export declare const buildGoogleAuthorizeUrl: () => {
    url: string;
    state: string;
    verifier: string;
};
/**
 * Exchanges the authorization code at Cognito's token endpoint and returns
 * the verified Google profile carried by the ID token.
 */
export declare const exchangeCodeForProfile: (code: string, verifier: string) => Promise<GoogleProfile>;
