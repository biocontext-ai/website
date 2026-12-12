import { timingSafeEqual } from "crypto"
import { NextRequest, NextResponse } from "next/server"
import "server-only"

import { getClientIp } from "@/lib/client-ip"
import { env } from "@/lib/env"
import { checkIpRateLimit, createRateLimitError, RateLimitConfig } from "@/lib/rate-limiting"
import { logSecurityEventFromRequest, SecurityEventType } from "@/lib/security-events"

const CRON_RATE_LIMIT: RateLimitConfig = {
  windowMs: 60 * 1000,
  maxRequests: 20,
  resourceType: "cron",
}

const CRON_DAILY_RATE_LIMIT: RateLimitConfig = {
  windowMs: 24 * 60 * 60 * 1000,
  maxRequests: 100,
  resourceType: "cron-daily",
}

function hasValidCronToken(authHeader: string | null): boolean {
  const expectedToken = env.CRON_SECRET
  const providedToken = authHeader?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!expectedToken || !providedToken) return false

  const expectedBuffer = Buffer.from(expectedToken, "utf8")
  const providedBuffer = Buffer.from(providedToken, "utf8")
  return expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer)
}

/**
 * Returns null when the request carries the cron bearer token and the job is within its limits, otherwise the
 * response to send (401 or 429). Limits are counted per job path, because the scheduler may call the container
 * directly without any forwarding headers.
 */
export async function verifyCronRequest(request: NextRequest): Promise<NextResponse | null> {
  const authHeader = request.headers.get("authorization")
  const clientIp = getClientIp(request.headers)
  const path = request.nextUrl.pathname

  if (!hasValidCronToken(authHeader)) {
    await logSecurityEventFromRequest(request, SecurityEventType.CRON_AUTH_FAILURE, {
      action: "cron_authentication",
      success: false,
      metadata: {
        hasAuthHeader: !!authHeader,
        path,
        ip: clientIp,
      },
    })
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const rateLimitKey = `cron:${path}`

  for (const [config, window] of [
    [CRON_RATE_LIMIT, "1 minute"],
    [CRON_DAILY_RATE_LIMIT, "24 hours"],
  ] as const) {
    const result = await checkIpRateLimit(rateLimitKey, config)
    if (result.allowed) continue

    await logSecurityEventFromRequest(request, SecurityEventType.RATE_LIMIT_EXCEEDED, {
      action: config === CRON_RATE_LIMIT ? "cron_rate_limit_minute" : "cron_rate_limit_daily",
      success: false,
      metadata: { path, ip: clientIp, limit: config.maxRequests, window, resetTime: result.resetTime },
    })
    return createRateLimitError(result)
  }

  return null
}
