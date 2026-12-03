# Cognito Pre sign-up Lambda (Google account linking)

Links a Google identity to a native Cognito user (matched by verified email,
created when missing) with `AdminLinkProviderForUser`.

## Deploy

1. Create a Lambda function (Node.js 20 or later, handler `index.handler`) and
   upload `index.mjs`. The AWS SDK v3 is included in the runtime.
2. Give the function's execution role this policy, scoped to the user pool ARN:
   - `cognito-idp:AdminGetUser`
   - `cognito-idp:ListUsers`
   - `cognito-idp:AdminCreateUser`
   - `cognito-idp:AdminSetUserPassword`
   - `cognito-idp:AdminUpdateUserAttributes`
   - `cognito-idp:AdminLinkProviderForUser`
3. In the user pool, open **Extensions > Lambda triggers**, add a
   **Pre sign-up** trigger and select this function.
4. Give the server's AWS credentials `cognito-idp:DescribeUserPool`,
   `AdminDeleteUser`, `AdminSetUserPassword` and `ListUsers`. The server only
   migrates legacy Google users (deleting their unlinked profile) when it can
   see this trigger on the pool; otherwise it keeps the legacy sign-in.
5. Make sure the Google identity provider maps `email`, `email_verified` and
   `name`.

## Notes

- Pool setting `AttributesRequireVerificationBeforeUpdate` must include
  `email`. The app client otherwise allows self-service `UpdateUserAttributes`
  to store a new address with `email_verified=false` on a confirmed user; the
  ListUsers native fallback below would then treat that row as a link target.
  With that pool setting, Cognito keeps the prior verified email active until
  the new value is confirmed, so the fallback can keep accepting confirmed
  natives (including migrated `email_verified=false` healed via Google proof).
- A Google identity can only be linked before it has signed in. A pre-existing
  `Google_<sub>` user must be deleted first; the server does this on the next
  Google sign-in for legacy users.
- On the first linked sign-in Cognito sometimes returns "Already found an
  entry for username Google_...". The Express callback retries once
  automatically.
- The native user is created with an unknown random password. The app asks the
  user to set one on the Change Password page.
