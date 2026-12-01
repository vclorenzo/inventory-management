-- AlterTable
ALTER TABLE "Users" ADD COLUMN "passwordSetAt" TIMESTAMP(3);

-- Existing accounts already have a way to sign in with a password, so they
-- do not need the first-time "set password" screen. Legacy Google accounts
-- are reset to NULL when they are migrated on their next Google sign-in.
UPDATE "Users" SET "passwordSetAt" = "created_at";
