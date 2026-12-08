import { getClientIp, toRateLimitKey, UNKNOWN_CLIENT_IP } from "@/lib/client-ip"
import { prisma } from "@/lib/prisma"
import { Prisma } from "@prisma/client"
import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "node:crypto"
import "server-only"

export interface RateLimitConfig {
  windowMs: number
  maxRequests: number
  resourceType: string
}

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  resetTime: Date
  totalRequests: number
  limit: number
}

const DAY_MS = 24 * 60 * 60 * 1000

export const RATE_LIMITS = {
  REVIEWS: {
    windowMs: DAY_MS,
    maxRequests: 20,
    resourceType: "reviews",
  },
  COLLECTIONS: {
    windowMs: DAY_MS,
    maxRequests: 50,
    resourceType: "collections",
  },
  REPORTS_AUTHENTICATED: {
    windowMs: DAY_MS,
    maxRequests: 100,
    resourceType: "reports",
  },
  REPORTS_UNAUTHENTICATED: {
    windowMs: DAY_MS,
    maxRequests: 50,
    resourceType: "reports",
  },
  CHAT: {
    windowMs: 60 * 60 * 1000,
    maxRequests: 300,
    resourceType: "chat",
  },
} as const

interface RateLimitRow {
  requestCount: number
  windowStartTime: Date
}

function toRateLimitResult(row: RateLimitRow | undefined, config: RateLimitConfig, now: Date): RateLimitResult {
  if (!row) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: new Date(now.getTime() + config.windowMs),
      totalRequests: config.maxRequests,
      limit: config.maxRequests,
    }
  }

  return {
    allowed: row.requestCount <= config.maxRequests,
    remaining: Math.max(0, config.maxRequests - row.requestCount),
    resetTime: new Date(new Date(row.windowStartTime).getTime() + config.windowMs),
    totalRequests: Math.min(row.requestCount, config.maxRequests),
    limit: config.maxRequests,
  }
}

/**
 * Counts one request atomically: a single INSERT ... ON CONFLICT DO UPDATE either creates the row, resets an
 * expired window, or increments the counter (capped at maxRequests + 1). The request is allowed when the
 * returned count is at most maxRequests.
 */
async function countRequest(
  keyColumn: "userId" | "ipAddress",
  key: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  const now = new Date()
  const windowStart = new Date(now.getTime() - config.windowMs)
  const cap = config.maxRequests + 1
  const column = Prisma.raw(`"${keyColumn}"`)

  const rows = await prisma.$queryRaw<RateLimitRow[]>`
    INSERT INTO "RateLimit" ("id", ${column}, "resourceType", "requestCount", "windowStartTime", "lastRequestTime", "createdAt", "updatedAt")
    VALUES (${randomUUID()}, ${key}, ${config.resourceType}, 1, ${now}::timestamp(3), ${now}::timestamp(3), ${now}::timestamp(3), ${now}::timestamp(3))
    ON CONFLICT (${column}, "resourceType") DO UPDATE SET
      "requestCount" = CASE
        WHEN "RateLimit"."windowStartTime" < ${windowStart}::timestamp(3) THEN 1
        ELSE LEAST("RateLimit"."requestCount" + 1, ${cap}::integer)
      END,
      "windowStartTime" = CASE
        WHEN "RateLimit"."windowStartTime" < ${windowStart}::timestamp(3) THEN ${now}::timestamp(3)
        ELSE "RateLimit"."windowStartTime"
      END,
      "lastRequestTime" = ${now}::timestamp(3),
      "updatedAt" = ${now}::timestamp(3)
    RETURNING "requestCount", "windowStartTime"
  `

  return toRateLimitResult(rows[0], config, now)
}

export async function checkUserRateLimit(userId: string, config: RateLimitConfig): Promise<RateLimitResult> {
  return countRequest("userId", userId, config)
}

export async function checkIpRateLimit(clientIp: string, config: RateLimitConfig): Promise<RateLimitResult> {
  return countRequest("ipAddress", toRateLimitKey(clientIp), config)
}

export async function checkRateLimit(
  request: NextRequest,
  userId: string | null,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  if (userId) {
    return checkUserRateLimit(userId, config)
  }

  const ipAddress = getClientIp(request.headers)
  if (ipAddress === UNKNOWN_CLIENT_IP) {
    return toRateLimitResult(undefined, config, new Date())
  }

  return checkIpRateLimit(ipAddress, config)
}

export function createRateLimitError(result: RateLimitResult, extraHeaders: Record<string, string> = {}): NextResponse {
  const retryAfter = Math.max(0, Math.ceil((result.resetTime.getTime() - Date.now()) / 1000))

  return NextResponse.json(
    {
      error: "Rate limit exceeded",
      message: `Too many requests. Please try again after ${result.resetTime.toUTCString()}`,
      resetTime: result.resetTime.toISOString(),
      retryAfter,
    },
    {
      status: 429,
      headers: {
        ...extraHeaders,
        "Retry-After": retryAfter.toString(),
        "X-RateLimit-Limit": result.limit.toString(),
        "X-RateLimit-Remaining": result.remaining.toString(),
        "X-RateLimit-Reset": result.resetTime.toISOString(),
      },
    },
  )
}
