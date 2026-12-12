import { createServerErrorResponse, createV1SuccessResponse } from "@/lib/api-response"
import { CACHE_TAGS } from "@/lib/cache-tags"
import { getAllMCPServers } from "@/lib/registry"
import { cacheLife, cacheTag } from "next/cache"
import { connection } from "next/server"

async function getCachedServers() {
  "use cache"
  cacheLife("hours")
  cacheTag(CACHE_TAGS.registryList)

  return getAllMCPServers()
}

/**
 * GET /api/v1/registry
 *
 * Returns a list of all MCP servers from the registry.
 * This is a public read-only endpoint.
 *
 * @returns Array of MCP servers with basic information and review summaries
 */
export async function GET() {
  await connection()

  try {
    const servers = await getCachedServers()

    return createV1SuccessResponse(servers, {
      version: "v1",
      total: servers.length,
    })
  } catch (error) {
    console.error("Error fetching MCP servers:", error)
    return createServerErrorResponse("Failed to fetch MCP servers", "v1")
  }
}
