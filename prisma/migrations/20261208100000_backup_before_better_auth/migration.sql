-- Keeps a copy of the data that the following migrations change or delete, in the schema "pre_better_auth_backup".
-- The copy lives in the same database because production has no other backup. Drop the schema once the new release has run
-- without problems: DROP SCHEMA "pre_better_auth_backup" CASCADE;
BEGIN;

CREATE SCHEMA IF NOT EXISTS "pre_better_auth_backup";

CREATE TABLE "pre_better_auth_backup"."User" AS TABLE "User";
CREATE TABLE "pre_better_auth_backup"."Account" AS TABLE "Account";
CREATE TABLE "pre_better_auth_backup"."Session" AS TABLE "Session";
CREATE TABLE "pre_better_auth_backup"."VerificationToken" AS TABLE "VerificationToken";
CREATE TABLE "pre_better_auth_backup"."Authenticator" AS TABLE "Authenticator";
CREATE TABLE "pre_better_auth_backup"."ChatRateLimit" AS TABLE "ChatRateLimit";
CREATE TABLE "pre_better_auth_backup"."RateLimit" AS TABLE "RateLimit";
CREATE TABLE "pre_better_auth_backup"."ChatMessage_userId" AS
  SELECT "id", "userId" FROM "ChatMessage" WHERE "userId" IS NOT NULL;

COMMIT;
