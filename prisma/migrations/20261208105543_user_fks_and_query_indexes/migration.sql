BEGIN;

-- Clear userIds that point to deleted users so the new foreign keys can be created
UPDATE "RateLimit" SET "userId" = NULL
WHERE "userId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "User" WHERE "User"."id" = "RateLimit"."userId");

UPDATE "ChatMessage" SET "userId" = NULL
WHERE "userId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "User" WHERE "User"."id" = "ChatMessage"."userId");

-- DropIndex
DROP INDEX "ChatRateLimit_userId_idx";

-- DropIndex
DROP INDEX "RateLimit_userId_resourceType_idx";

-- DropIndex
DROP INDEX "RateLimit_ipAddress_resourceType_idx";

-- DropIndex
DROP INDEX "McpServer_identifier_idx";

-- DropIndex
DROP INDEX "GitHubStars_mcpServerId_idx";

-- DropIndex
DROP INDEX "GitHubReadme_mcpServerId_idx";

-- DropIndex
DROP INDEX "Collection_slug_idx";

-- DropIndex
DROP INDEX "CollectionItem_collectionId_idx";

-- DropIndex
DROP INDEX "BlogPost_slug_idx";

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "McpServer_url_idx" ON "McpServer"("url");

-- CreateIndex
CREATE INDEX "McpServerReport_mcpServerId_createdAt_idx" ON "McpServerReport"("mcpServerId", "createdAt");

-- CreateIndex
CREATE INDEX "ChatMessage_userId_idx" ON "ChatMessage"("userId");

-- CreateIndex
CREATE INDEX "ChatMessage_createdAt_idx" ON "ChatMessage"("createdAt");

-- CreateIndex
CREATE INDEX "ChatMessageToolCalls_createdAt_idx" ON "ChatMessageToolCalls"("createdAt");

-- AddForeignKey
ALTER TABLE "RateLimit" ADD CONSTRAINT "RateLimit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

COMMIT;
