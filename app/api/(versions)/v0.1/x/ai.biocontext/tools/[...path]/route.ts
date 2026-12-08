import { logger } from "@/lib/monitoring"
import {
  BIOCONTEXT_META_KEY,
  enforceRegistryRateLimit,
  findServerResponse,
  getRegistryServerResponses,
  getRegistryServerTools,
  joinPathSegments,
  paginate,
  parseListQuery,
  registryError,
  registryJson,
  registryOptions,
} from "@/lib/registry-serverjson"
import { connection, NextRequest, NextResponse } from "next/server"

const SERVER_NAME_PATH = /^([^/]+\/[^/]+)\/?$/

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  await connection()

  const limited = await enforceRegistryRateLimit(request)
  if (limited) return limited

  const { path } = await params
  const match = joinPathSegments(path)?.match(SERVER_NAME_PATH)
  if (!match) {
    return registryError("Not found. Use /v0.1/x/ai.biocontext/tools/{serverName}", 404)
  }

  const parsed = parseListQuery(request.nextUrl.searchParams, {})
  if (parsed instanceof NextResponse) return parsed
  const { limit, after } = parsed

  try {
    const entry = findServerResponse(await getRegistryServerResponses(), match[1])
    if (!entry) {
      return registryError("Server not found", 404)
    }

    const tools = await getRegistryServerTools(entry.server._meta[BIOCONTEXT_META_KEY].identifier)
    const indexed = tools.map((tool, index) => ({ key: `${tool.name}\u0000${String(index).padStart(6, "0")}`, tool }))
    const { page, nextCursor } = paginate(indexed, (item) => item.key, limit, after)

    return registryJson({
      server: { name: entry.server.name, version: entry.server.version },
      tools: page.map((item) => item.tool),
      metadata: { count: page.length, total: tools.length, ...(nextCursor ? { nextCursor } : {}) },
    })
  } catch (error) {
    logger.error("Error fetching registry server tools (v0.1)", error instanceof Error ? error : undefined)
    return registryError("Failed to fetch tools", 500)
  }
}

export function OPTIONS() {
  return registryOptions()
}
