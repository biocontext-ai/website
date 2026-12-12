-- Additive only: new nullable McpServer columns and two new tables for the official MCP Registry sync.
-- No existing row or column is changed. The unique index on registryName is safe because the column starts NULL.
BEGIN;

-- AlterTable
ALTER TABLE "McpServer" ADD COLUMN     "contentHash" TEXT,
ADD COLUMN     "contentUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "registryName" TEXT,
ADD COLUMN     "remoteTransport" TEXT;

-- CreateTable
CREATE TABLE "McpServerUpstream" (
    "id" TEXT NOT NULL,
    "mcpServerId" TEXT NOT NULL,
    "officialName" TEXT,
    "version" TEXT,
    "status" TEXT,
    "statusMessage" TEXT,
    "publishedAt" TIMESTAMP(3),
    "upstreamUpdatedAt" TIMESTAMP(3),
    "matchedBy" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "candidates" JSONB NOT NULL DEFAULT '[]',
    "matchedAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "McpServerUpstream_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegistrySyncState" (
    "id" TEXT NOT NULL,
    "mode" TEXT,
    "cursor" TEXT,
    "runStartedAt" TIMESTAMP(3),
    "checkpoint" TIMESTAMP(3),
    "lastFullSyncAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "lockedUntil" TIMESTAMP(3),
    "lastError" TEXT,
    "stats" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RegistrySyncState_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "McpServerUpstream_mcpServerId_key" ON "McpServerUpstream"("mcpServerId");

-- CreateIndex
CREATE INDEX "McpServerUpstream_officialName_idx" ON "McpServerUpstream"("officialName");

-- CreateIndex
CREATE INDEX "McpServerUpstream_status_idx" ON "McpServerUpstream"("status");

-- CreateIndex
CREATE UNIQUE INDEX "McpServer_registryName_key" ON "McpServer"("registryName");

-- AddForeignKey
ALTER TABLE "McpServerUpstream" ADD CONSTRAINT "McpServerUpstream_mcpServerId_fkey" FOREIGN KEY ("mcpServerId") REFERENCES "McpServer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
