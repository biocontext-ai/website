import { logger } from "@/lib/monitoring"
import {
  BIOCONTEXT_META_KEY,
  enforceRegistryRateLimit,
  getRegistryServerResponses,
  paginate,
  parseListQuery,
  registryError,
  registryJson,
  registryOptions,
  type ServerList,
  type ServerResponse,
} from "@/lib/registry-serverjson"
import { connection, NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const filterShape = {
  search: z.string().max(200).optional(),
  version: z.string().max(255).optional(),
  updated_since: z.iso.datetime({ offset: true }).optional(),
  include_deleted: z.enum(["true", "false"]).optional(),
}

function matchesSearch(entry: ServerResponse, term: string): boolean {
  const meta = entry.server._meta[BIOCONTEXT_META_KEY]
  const haystack = [entry.server.name, entry.server.title, meta.identifier, meta.description, ...meta.keywords]
  return haystack.some((value) => value.toLowerCase().includes(term))
}

export async function GET(request: NextRequest) {
  await connection()

  const limited = await enforceRegistryRateLimit(request)
  if (limited) return limited

  const parsed = parseListQuery(request.nextUrl.searchParams, filterShape)
  if (parsed instanceof NextResponse) return parsed
  const { limit, after } = parsed
  const { search, version, updated_since } = parsed.query

  try {
    let servers = await getRegistryServerResponses()

    const term = search?.trim().toLowerCase()
    if (term) {
      servers = servers.filter((entry) => matchesSearch(entry, term))
    }
    if (version && version !== "latest") {
      servers = servers.filter((entry) => entry.server.version === version)
    }
    if (updated_since) {
      const since = new Date(updated_since).getTime()
      servers = servers.filter((entry) => new Date(entry._meta[BIOCONTEXT_META_KEY].updatedAt).getTime() >= since)
    }

    const { page, nextCursor } = paginate(servers, (entry) => entry.server.name, limit, after)
    const body: ServerList = {
      servers: page,
      metadata: { count: page.length, ...(nextCursor ? { nextCursor } : {}) },
    }
    return registryJson(body)
  } catch (error) {
    logger.error("Error listing registry servers (v0.1)", error instanceof Error ? error : undefined)
    return registryError("Failed to list servers", 500)
  }
}

export function OPTIONS() {
  return registryOptions()
}
