import { CACHE_TAGS } from "@/lib/cache-tags"
import type { ChatMcpServerOption } from "@/lib/chat-schema"
import { logger } from "@/lib/monitoring"
import { prisma } from "@/lib/prisma"
import { EXAMPLE_SERVER_IDENTIFIER } from "@/lib/registry"
import { cacheLife, cacheTag } from "next/cache"
import { connection, NextResponse } from "next/server"

async function getChatMcpServers(): Promise<ChatMcpServerOption[]> {
  "use cache"
  cacheLife("hours")
  cacheTag(CACHE_TAGS.registryList)

  const servers = await prisma.mcpServer.findMany({
    where: {
      identifier: { not: EXAMPLE_SERVER_IDENTIFIER },
      url: { not: null },
    },
    select: {
      name: true,
      url: true,
      identifier: true,
      description: true,
      tokenCount: true,
      _count: { select: { mcpTools: true } },
    },
    orderBy: { name: "asc" },
  })

  return servers.flatMap((server) =>
    server.url
      ? [
          {
            name: server.name,
            url: server.url,
            identifier: server.identifier,
            description: server.description,
            toolCount: server._count.mcpTools,
            tokenCount: server.tokenCount,
          },
        ]
      : [],
  )
}

export async function GET() {
  await connection()

  try {
    return NextResponse.json(await getChatMcpServers())
  } catch (error) {
    logger.error("Error fetching MCP servers", error instanceof Error ? error : undefined)
    return NextResponse.json({ error: "Failed to fetch MCP servers" }, { status: 500 })
  }
}
