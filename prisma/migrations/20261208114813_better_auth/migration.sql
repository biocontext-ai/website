-- Converts the Auth.js tables to the Better Auth schema.
-- Users and their GitHub/LinkedIn account links are kept. Sessions and stored provider tokens are removed,
-- so everyone signs in once more and Better Auth stores fresh, encrypted tokens.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Authenticator") THEN
    RAISE EXCEPTION 'better_auth: the Authenticator table has rows that this migration would delete';
  END IF;
END $$;

CREATE TEMP TABLE "_better_auth_check" ON COMMIT DROP AS
SELECT
  (SELECT count(*) FROM "User") AS users,
  (SELECT count(*) FROM "User" WHERE "emailVerified" IS NOT NULL) AS verified_users,
  (SELECT count(*) FROM "Account") AS accounts,
  (SELECT md5(coalesce(string_agg("provider" || ':' || "providerAccountId" || ':' || "userId", ',' ORDER BY "provider", "providerAccountId"), ''))
     FROM "Account") AS account_links;

-- User: boolean emailVerified
ALTER TABLE "User" ADD COLUMN "emailVerifiedFlag" BOOLEAN NOT NULL DEFAULT false;
UPDATE "User" SET "emailVerifiedFlag" = true WHERE "emailVerified" IS NOT NULL;
ALTER TABLE "User" DROP COLUMN "emailVerified";
ALTER TABLE "User" RENAME COLUMN "emailVerifiedFlag" TO "emailVerified";

-- Account: surrogate key, Better Auth column names, no plaintext tokens
ALTER TABLE "Account" DROP CONSTRAINT "Account_pkey";
ALTER TABLE "Account" ADD COLUMN "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text;
ALTER TABLE "Account" ALTER COLUMN "id" DROP DEFAULT;
ALTER TABLE "Account" ADD CONSTRAINT "Account_pkey" PRIMARY KEY ("id");
ALTER TABLE "Account" RENAME COLUMN "provider" TO "providerId";
ALTER TABLE "Account" RENAME COLUMN "providerAccountId" TO "accountId";
ALTER TABLE "Account" RENAME COLUMN "access_token" TO "accessToken";
ALTER TABLE "Account" RENAME COLUMN "refresh_token" TO "refreshToken";
ALTER TABLE "Account" RENAME COLUMN "id_token" TO "idToken";
UPDATE "Account" SET "accessToken" = NULL, "refreshToken" = NULL, "idToken" = NULL;
ALTER TABLE "Account"
  ADD COLUMN "accessTokenExpiresAt" TIMESTAMP(3),
  ADD COLUMN "refreshTokenExpiresAt" TIMESTAMP(3),
  ADD COLUMN "password" TEXT,
  DROP COLUMN "type",
  DROP COLUMN "expires_at",
  DROP COLUMN "token_type",
  DROP COLUMN "session_state";
CREATE UNIQUE INDEX "Account_providerId_accountId_key" ON "Account"("providerId", "accountId");

-- Session: Auth.js sessions cannot be used by Better Auth
DELETE FROM "Session";
ALTER TABLE "Session" RENAME COLUMN "sessionToken" TO "token";
ALTER TABLE "Session" RENAME COLUMN "expires" TO "expiresAt";
ALTER INDEX "Session_sessionToken_key" RENAME TO "Session_token_key";
ALTER TABLE "Session"
  ADD COLUMN "id" TEXT NOT NULL,
  ADD COLUMN "ipAddress" TEXT,
  ADD COLUMN "userAgent" TEXT;
ALTER TABLE "Session" ADD CONSTRAINT "Session_pkey" PRIMARY KEY ("id");

-- Verification: Better Auth stores OAuth state here
CREATE TABLE "Verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier");

-- Auth.js-only tables
DROP TABLE "VerificationToken";
DROP TABLE "Authenticator";

-- Abort if any user or account link changed
DO $$
DECLARE
  before "_better_auth_check"%ROWTYPE;
BEGIN
  SELECT * INTO before FROM "_better_auth_check";
  IF (SELECT count(*) FROM "User") <> before.users THEN
    RAISE EXCEPTION 'better_auth: user count changed';
  END IF;
  IF (SELECT count(*) FROM "User" WHERE "emailVerified") <> before.verified_users THEN
    RAISE EXCEPTION 'better_auth: emailVerified conversion incomplete';
  END IF;
  IF (SELECT count(*) FROM "Account") <> before.accounts THEN
    RAISE EXCEPTION 'better_auth: account count changed';
  END IF;
  IF (SELECT md5(coalesce(string_agg("providerId" || ':' || "accountId" || ':' || "userId", ',' ORDER BY "providerId", "accountId"), ''))
      FROM "Account") <> before.account_links THEN
    RAISE EXCEPTION 'better_auth: account links changed';
  END IF;
END $$;

COMMIT;
