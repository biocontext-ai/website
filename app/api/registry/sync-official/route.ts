import { verifyCronRequest } from "@/lib/cron"
import { createErrorResponse, createSuccessResponse } from "@/lib/error-handling"
import { logger } from "@/lib/monitoring"
import { runOfficialRegistrySync } from "@/lib/registry-upstream"
import { connection, NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const DEFAULT_BUDGET_SECONDS = 50

const querySchema = z.object({
  mode: z.enum(["auto", "full", "incremental"]).default("auto"),
  budget: z.coerce.number().int().min(5).max(280).default(DEFAULT_BUDGET_SECONDS),
})

async function handleSync(request: NextRequest, method: string) {
  await connection()
  logger.apiRequest(method, "/api/registry/sync-official")

  const cronRejection = await verifyCronRequest(request)
  if (cronRejection) return cronRejection

  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query", details: z.treeifyError(parsed.error) }, { status: 400 })
  }

  try {
    const result = await runOfficialRegistrySync({ mode: parsed.data.mode, budgetMs: parsed.data.budget * 1000 })
    if (result.status === "locked") {
      return NextResponse.json({ error: "A sync is already running", ...result }, { status: 409 })
    }
    logger.info("Official registry sync finished a chunk", { ...result })
    return createSuccessResponse({ success: true, ...result })
  } catch (error) {
    logger.error("Official registry sync failed", error instanceof Error ? error : new Error(String(error)))
    return createErrorResponse(error, "Official registry sync failed")
  }
}

export async function POST(request: NextRequest) {
  return handleSync(request, "POST")
}

export async function GET(request: NextRequest) {
  return handleSync(request, "GET")
}
