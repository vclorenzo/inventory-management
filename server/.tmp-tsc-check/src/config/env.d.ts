export declare const JWT_SECRET: string;
export type S3Config = {
    accessKeyId: string;
    secretAccessKey: string;
    /** Only set for temporary (STS) credentials. */
    sessionToken?: string;
    region: string;
    bucket: string;
    /** Public origin that uploaded objects are served from. */
    publicBaseUrl: string;
};
/**
 * S3 settings for product images. Validated lazily (on first use) so the
 * server can still boot when image uploads are not configured yet.
 */
export declare const getS3Config: () => S3Config;
export type CognitoConfig = {
    region: string;
    userPoolId: string;
    clientId: string;
    /** Only set when the app client was created with a secret. */
    clientSecret?: string;
    issuer: string;
};
/**
 * AWS Cognito user-pool settings, shared by password sign-in, token
 * verification and the import script. Validated lazily (on first use) so the
 * server can still boot when Cognito is not configured yet.
 */
export declare const getCognitoConfig: () => CognitoConfig;
export type CognitoGoogleConfig = {
    /** Hosted UI domain, e.g. https://<prefix>.auth.<region>.amazoncognito.com */
    domain: string;
    /** Must match one of the app client's callback URLs. */
    redirectUri: string;
    /** Frontend origin users are sent back to after sign-in. */
    clientUrl: string;
};
/**
 * Hosted-UI settings that only the Google sign-in flow needs. Validated
 * lazily so password sign-in works without them.
 */
export declare const getCognitoGoogleConfig: () => CognitoGoogleConfig;
export type MailConfig = {
    accessKeyId: string;
    secretAccessKey: string;
    /** Only set for temporary (STS) credentials. */
    sessionToken?: string;
    region: string;
    fromEmail: string;
};
/**
 * AWS SES settings. Validated lazily (on first use) so the server can still
 * boot when email is not configured yet.
 */
export declare const getMailConfig: () => MailConfig;
