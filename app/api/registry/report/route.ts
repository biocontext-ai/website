import { getOptionalAuth } from "@/lib/auth"
import { getClientIp } from "@/lib/client-ip"
import { createErrorResponse, createSuccessResponse } from "@/lib/error-handling"
import { logger } from "@/lib/monitoring"
import { prisma } from "@/lib/prisma"
import { checkRateLimit, createRateLimitError, RATE_LIMITS } from "@/lib/rate-limiting"
import { readJson } from "@/lib/request-body"
import { safeDecodeURIComponent } from "@/lib/utils"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const ANONYMOUS_REPORTS_PER_SERVER_PER_DAY = 10

const reportApiSchema = z.object({
  reason: z.string().min(1, "Reason is required").max(100, "Reason must be 100 characters or less"),
  explanation: z
    .string()
    .min(10, "Explanation must be at least 10 characters")
    .max(1000, "Explanation must be 1000 characters or less"),
  identifier: z.string().nonempty("Identifier is required"),
})

export async function POST(request: NextRequest) {
  try {
    const user = await getOptionalAuth(request)
    const userId = user?.id

    const ipAddress = getClientIp(request.headers)

    const rateLimitResult = await checkRateLimit(
      request,
      userId ?? null,
      userId ? RATE_LIMITS.REPORTS_AUTHENTICATED : RATE_LIMITS.REPORTS_UNAUTHENTICATED,
    )

    if (!rateLimitResult.allowed) {
      logger.warn("Report rate limit exceeded", {
        userId: userId || "unauthenticated",
        ip: ipAddress,
        ...rateLimitResult,
      })
      return createRateLimitError(rateLimitResult)
    }

    const payload = reportApiSchema.parse(await readJson(request))
    const decodedIdentifier = safeDecodeURIComponent(payload.identifier)
    if (decodedIdentifier === null) {
      return NextResponse.json({ error: "Invalid identifier" }, { status: 400 })
    }

    const server = await prisma.mcpServer.findUnique({
      where: {
        identifier: decodedIdentifier,
      },
      select: { id: true },
    })

    if (!server) {
      return NextResponse.json({ error: "No MCP server with this id found." }, { status: 404 })
    }

    if (!userId) {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

      const recentReportsCount = await prisma.mcpServerReport.count({
        where: {
          mcpServerId: server.id,
          createdAt: {
            gte: twentyFourHoursAgo,
          },
        },
      })

      if (recentReportsCount >= ANONYMOUS_REPORTS_PER_SERVER_PER_DAY) {
        logger.warn("Anonymous report limit exceeded for server", {
          serverId: server.id,
          identifier: decodedIdentifier,
          recentReportsCount,
        })
        return NextResponse.json(
          {
            error:
              "This server has received the maximum number of anonymous reports for today. Please sign in to submit a report.",
          },
          { status: 429 },
        )
      }
    }

    await prisma.mcpServerReport.create({
      data: {
        mcpServerId: server.id,
        reason: payload.reason,
        explanation: payload.explanation,
      },
    })

    logger.info("MCP server reported", {
      serverId: server.id,
      identifier: decodedIdentifier,
      userId: userId || "unauthenticated",
      ip: ipAddress,
    })

    return createSuccessResponse({
      message: "MCP server is reported.",
    })
  } catch (error) {
    logger.error("Failed to report MCP server", error as Error)
    return createErrorResponse(error, "Failed to report MCP server.")
  }
}
