-- Removes the storage of the retired free chat tier.
-- ChatRateLimit held only the per-user daily counter of the free tier. The RateLimit rows with the resource types
-- "chat-community-ip" and "chat-community-global" held its per-IP and global counters (IP rows contain an address).
-- Earlier releases still write to ChatRateLimit, so apply this only together with the release that removed the free tier.
BEGIN;

-- DeleteRows
DELETE FROM "RateLimit" WHERE "resourceType" IN ('chat-community-ip', 'chat-community-global');

-- DropForeignKey
ALTER TABLE "ChatRateLimit" DROP CONSTRAINT "ChatRateLimit_userId_fkey";

-- DropTable
DROP TABLE "ChatRateLimit";

COMMIT;
