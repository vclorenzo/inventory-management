export declare const hashPassword: (password: string) => Promise<string>;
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
export declare const syncCognitoUser: ({ sub, email, name, passwordSet, }: {
    sub: string;
    email: string;
    name: string;
    passwordSet?: boolean;
}) => Promise<SyncedUser>;
/**
 * Upgrades a legacy Google sign-in (an unlinked `Google_<sub>` profile) so the
 * next Google sign-in is linked to a native user by the Pre sign-up Lambda.
 * Deletes the federated profile, detaches it from the Prisma row, and resets
 * `passwordSetAt` only when no native Cognito user exists for the email
 * (otherwise the user already has a password).
 */
export declare const prepareLegacyGoogleMigration: ({ sub, username, email, }: {
    sub: string;
    username: string;
    email: string;
}) => Promise<void>;
/** Starts email/password sign-up. The Prisma row is created on confirmation. */
export declare const registerUser: ({ name, email, password, }: {
    name: string;
    email: string;
    password: string;
}) => Promise<{
    username: `${string}-${string}-${string}-${string}-${string}`;
}>;
export declare const resendRegistrationCode: ({ email, username, }: {
    email: string;
    username: string;
}) => Promise<void>;
export declare const confirmRegistration: ({ email, username, code, }: {
    email: string;
    username: string;
    code: string;
}) => Promise<SyncedUser>;
export type SignInOutcome = ({
    status: "signed_in";
} & SyncedUser) | {
    status: "new_password_required";
    session: string;
    username: string;
};
export declare const signInWithPassword: ({ email, password, }: {
    email: string;
    password: string;
}) => Promise<SignInOutcome>;
export declare const completeNewPassword: ({ username, session, password, }: {
    username: string;
    session: string;
    password: string;
}) => Promise<SyncedUser>;
export declare const requestPasswordReset: (email: string) => Promise<void>;
export declare const confirmPasswordReset: (input: {
    email: string;
    code: string;
    password: string;
}) => Promise<void>;
export declare const changePassword: ({ userId, oldPassword, newPassword, }: {
    userId: string;
    oldPassword: string;
    newPassword: string;
}) => Promise<void>;
/**
 * Lets a Google-created account choose its first password. Not usable once a
 * password exists; use `changePassword` (which verifies the old one) then.
 */
export declare const setInitialPassword: ({ userId, newPassword, }: {
    userId: string;
    newPassword: string;
}) => Promise<void>;
