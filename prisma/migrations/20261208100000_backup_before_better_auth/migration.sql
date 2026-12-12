-- Copies the authentication data that the following migrations convert, so it can be restored if needed.
BEGIN;

CREATE TABLE "_backup_pre_better_auth_User" AS TABLE "User";
CREATE TABLE "_backup_pre_better_auth_Account" AS TABLE "Account";
CREATE TABLE "_backup_pre_better_auth_Session" AS TABLE "Session";
CREATE TABLE "_backup_pre_better_auth_VerificationToken" AS TABLE "VerificationToken";
CREATE TABLE "_backup_pre_better_auth_Authenticator" AS TABLE "Authenticator";
CREATE TABLE "_backup_pre_better_auth_ChatRateLimit" AS TABLE "ChatRateLimit";
CREATE TABLE "_backup_pre_better_auth_RateLimit" AS TABLE "RateLimit";
CREATE TABLE "_backup_pre_better_auth_ChatMessage_userId" AS
  SELECT "id", "userId" FROM "ChatMessage" WHERE "userId" IS NOT NULL;

COMMIT;
