import { verifyCronRequest } from "@/lib/cron"
import { createErrorResponse, createSuccessResponse } from "@/lib/error-handling"
import { prisma } from "@/lib/prisma"
import { connection, NextRequest } from "next/server"

const RATE_LIMIT_RETENTION_MS = 2 * 24 * 60 * 60 * 1000

export async function GET(request: NextRequest) {
  await connection()
  try {
    const cronRejection = await verifyCronRequest(request)
    if (cronRejection) return cronRejection

    const { count } = await prisma.rateLimit.deleteMany({
      where: { windowStartTime: { lt: new Date(Date.now() - RATE_LIMIT_RETENTION_MS) } },
    })

    return createSuccessResponse({ success: true, deleted: count, timestamp: new Date().toISOString() })
  } catch (error) {
    return createErrorResponse(error, "Failed to clean up rate limit records")
  }
}
