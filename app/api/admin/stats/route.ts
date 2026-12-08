import { createAuthHandler } from "@/lib/auth"
import { createErrorResponse, createSuccessResponse } from "@/lib/error-handling"
import { getRequestContext, logger } from "@/lib/monitoring"
import { prisma } from "@/lib/prisma"
import { McpServerStats, PeriodStats, StatsResponse } from "@/types/api"
import { connection, NextRequest } from "next/server"

async function getStatsForPeriod(daysAgo: number): Promise<PeriodStats> {
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - daysAgo)

  const totalMessages = await prisma.chatMessage.count({
    where: {
      createdAt: {
        gte: startDate,
      },
    },
  })

  const uniqueUsersResult = await prisma.$queryRaw<{ count: bigint }[]>`
    SELECT COUNT(DISTINCT "userId") AS count
    FROM "ChatMessage"
    WHERE "createdAt" >= ${startDate} AND "userId" IS NOT NULL
  `

  const toolCallGroups = await prisma.chatMessageToolCalls.groupBy({
    by: ["mcpServerId", "toolName"],
    where: {
      createdAt: {
        gte: startDate,
      },
      mcpServerId: {
        not: null,
      },
    },
    _count: {
      _all: true,
    },
  })

  const serverIds = [...new Set(toolCallGroups.map((group) => group.mcpServerId).filter((id) => id !== null))]
  const servers = await prisma.mcpServer.findMany({
    where: { id: { in: serverIds } },
    select: { id: true, name: true, identifier: true },
  })
  const serverById = new Map(servers.map((server) => [server.id, server]))

  const serverMap = new Map<string, McpServerStats>()

  for (const group of toolCallGroups) {
    const server = group.mcpServerId ? serverById.get(group.mcpServerId) : undefined
    if (!server) continue

    let serverStats = serverMap.get(server.id)
    if (!serverStats) {
      serverStats = {
        id: server.id,
        name: server.name,
        identifier: server.identifier,
        totalCalls: 0,
        toolCalls: [],
      }
      serverMap.set(server.id, serverStats)
    }

    serverStats.totalCalls += group._count._all
    serverStats.toolCalls.push({
      toolName: group.toolName,
      count: group._count._all,
    })
  }

  // Sort servers by total calls (descending)
  const mcpServers = Array.from(serverMap.values()).sort((a, b) => b.totalCalls - a.totalCalls)

  // Sort tool calls within each server by count (descending)
  for (const server of mcpServers) {
    server.toolCalls.sort((a, b) => b.count - a.count)
  }

  const modelUsageData = await prisma.chatMessage.groupBy({
    by: ["modelName"],
    where: {
      createdAt: {
        gte: startDate,
      },
      modelName: {
        not: null,
      },
    },
    _count: {
      id: true,
    },
    _sum: {
      totalTokens: true,
    },
  })

  const modelUsage = modelUsageData
    .map((item) => ({
      modelName: item.modelName || "unknown",
      totalCalls: item._count.id,
      totalTokens: item._sum.totalTokens || 0,
    }))
    .sort((a, b) => b.totalCalls - a.totalCalls)

  return {
    totalMessages,
    totalUsers: Number(uniqueUsersResult[0]?.count ?? 0),
    mcpServers,
    modelUsage,
  }
}

export const GET = createAuthHandler(async (request: NextRequest, user) => {
  await connection()
  const context = getRequestContext(request)
  logger.apiRequest("GET", "/api/admin/stats", { ...context, userId: user.id })

  try {
    // Get stats for different time periods
    const [last7Days, last30Days, last365Days] = await Promise.all([
      getStatsForPeriod(7),
      getStatsForPeriod(30),
      getStatsForPeriod(365),
    ])

    const response: StatsResponse = {
      last7Days,
      last30Days,
      last365Days,
    }

    return createSuccessResponse(response)
  } catch (error) {
    logger.error("Failed to fetch statistics", error as Error, { userId: user.id })
    return createErrorResponse(error, "Failed to fetch statistics")
  }
}, true)
