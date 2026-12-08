import { logger } from "@/lib/monitoring"
import {
  enforceRegistryRateLimit,
  findServerResponse,
  getRegistryServerResponses,
  joinPathSegments,
  registryError,
  registryJson,
  registryOptions,
  type ServerList,
} from "@/lib/registry-serverjson"
import { connection, NextRequest } from "next/server"

const VERSIONS_PATH = /^([^/]+\/[^/]+)\/versions(?:\/([^/]+))?\/?$/

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  await connection()

  const limited = await enforceRegistryRateLimit(request)
  if (limited) return limited

  const { path } = await params
  const joined = joinPathSegments(path)
  const match = joined?.match(VERSIONS_PATH)
  if (!match) {
    return registryError("Not found. Use /v0.1/servers/{serverName}/versions or /versions/{version|latest}", 404)
  }

  const [, name, version] = match

  try {
    const entry = findServerResponse(await getRegistryServerResponses(), name)
    if (!entry) {
      return registryError("Server not found", 404)
    }

    if (version === undefined) {
      const body: ServerList = { servers: [entry], metadata: { count: 1 } }
      return registryJson(body)
    }

    if (version !== "latest" && version !== entry.server.version) {
      return registryError("Server version not found", 404)
    }

    return registryJson(entry)
  } catch (error) {
    logger.error("Error fetching registry server (v0.1)", error instanceof Error ? error : undefined)
    return registryError("Failed to fetch server", 500)
  }
}

export function OPTIONS() {
  return registryOptions()
}
