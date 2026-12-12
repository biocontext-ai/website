import { generateMcpServerMessage, generateMcpServerPost, postToBluesky } from "@/lib/bluesky"
import { revalidateRegistry } from "@/lib/cache-tags"
import { verifyCronRequest } from "@/lib/cron"
import { ApiException, createErrorResponse, createSuccessResponse } from "@/lib/error-handling"
import { logger } from "@/lib/monitoring"
import { prisma } from "@/lib/prisma"
import { additionalTypeFromUrl, operatingSystemFromLabel, programmingLanguageFromLabel } from "@/lib/registry"
import { readTextWithLimit } from "@/lib/request-body"
import { compareStrings } from "@/lib/utils"
import { sendStreamMessage } from "@/lib/zulip"
import { RegistryUpdateResult } from "@/types/api"
import { ApplicationCategory, Prisma } from "@prisma/client"
import { validate } from "jsonschema"
import { connection, NextRequest } from "next/server"
import { createHash } from "node:crypto"

interface McpServerData {
  "@context": string
  "@type": string
  "@id": string
  "identifier": string
  "name": string
  "description": string
  "codeRepository": string
  "url"?: string
  "softwareHelp"?: {
    "@type": "CreativeWork"
    "url": string
    "name": string
  }
  "maintainer": Array<{
    "@type": "Person" | "Organization"
    "name": string
    "identifier"?: string
    "url"?: string
  }>
  "license": string
  "applicationCategory": (typeof ApplicationCategory)[keyof typeof ApplicationCategory]
  "keywords": string[]
  "datePublished"?: string
  "operatingSystem"?: string[]
  "programmingLanguage": string[]
  "featureList"?: string[]
  "additionalType"?: string[]
}

async function fetchJson(url: string, timeoutMs: number, maxSizeBytes: number): Promise<any> {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }
  return JSON.parse(await readTextWithLimit(response, maxSizeBytes))
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null)
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entry]) => entry !== undefined)
    .sort(([a], [b]) => compareStrings(a, b))
  return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`).join(",")}}`
}

interface HashedTool {
  name: string
  description: string | null
  inputSchema: string | null
  outputSchema: string | null
}

function computeContentHash(
  serverData: McpServerData,
  installationConfig: unknown,
  tokenCount: number | null,
  tools: HashedTool[],
): string {
  const sortedTools = tools.map((tool) => stableStringify(tool)).sort(compareStrings)
  return createHash("sha256")
    .update(stableStringify({ serverData, installationConfig: installationConfig ?? null, tokenCount, sortedTools }))
    .digest("hex")
}

function knownValues<T>(
  labels: string[] | undefined,
  fromLabel: (label: string) => T | undefined,
  serverData: McpServerData,
): T[] {
  return (labels ?? []).flatMap((label) => {
    const value = fromLabel(label)
    if (value === undefined) logger.warn("Skipped unknown registry value", { identifier: serverData.identifier, label })
    return value === undefined ? [] : [value]
  })
}

/**
 * Validate that ecosystem data has required schema.org context
 */
function validateEcosystemData(data: any[]): { valid: boolean; errors: string[] } {
  const errors: string[] = []

  if (!Array.isArray(data)) {
    errors.push("Data is not an array")
    return { valid: false, errors }
  }

  if (data.length === 0) {
    errors.push("Data array is empty")
    return { valid: false, errors }
  }

  data.forEach((item, index) => {
    if (!item["@context"] || item["@context"] !== "https://schema.org") {
      errors.push(`Item at index ${index} missing or invalid @context (expected "https://schema.org")`)
    }
  })

  return {
    valid: errors.length === 0,
    errors,
  }
}

export async function POST(request: NextRequest) {
  await connection()

  logger.apiRequest("POST", "/api/registry/update")

  const cronRejection = await verifyCronRequest(request)
  if (cronRejection) return cronRejection

  try {
    const schema = await fetchJson("https://biocontext.ai/schema.json", 10000, 5 * 1024 * 1024)
    const ecosystemData: McpServerData[] = await fetchJson(
      "https://biocontext.ai/registry.json",
      10000,
      5 * 1024 * 1024,
    )

    const validation = validateEcosystemData(ecosystemData)
    if (!validation.valid) {
      logger.error("Ecosystem data validation failed", new Error(validation.errors.join("; ")))
      return createErrorResponse(
        new ApiException(500, { message: `Invalid ecosystem data: ${validation.errors.join("; ")}` }),
      )
    }

    let mcpInstallConfigs: Record<string, any> = {}
    let mcpInstallConfigsLoaded = false
    try {
      const mcpJson = await fetchJson("https://biocontext.ai/mcp.json", 10000, 5 * 1024 * 1024)
      mcpInstallConfigs = mcpJson.mcpServers || {}
      mcpInstallConfigsLoaded = true
    } catch (error) {
      logger.warn("Failed to fetch mcp.json, keeping existing installation configs", error as Error)
    }

    // mcp_tools.json is large (>5MB) and grows with the registry — a single server
    // (e.g. ToolUniverse) can contribute thousands of tool schemas. Use a generous
    // size cap and timeout so the whole file is ingested rather than silently dropped.
    let mcpToolsData: Record<string, any> = {}
    let mcpToolsLoaded = false
    try {
      const mcpTools = await fetchJson("https://biocontext.ai/mcp_tools.json", 30000, 64 * 1024 * 1024)
      mcpToolsData = mcpTools.mcp_servers || {}
      mcpToolsLoaded = true
    } catch (error) {
      logger.warn("Failed to fetch mcp_tools.json, keeping existing tools", error as Error)
    }

    const results: RegistryUpdateResult[] = []
    let processedCount = 0
    let unchangedCount = 0
    let errorCount = 0

    logger.info("Starting registry update", { serverCount: ecosystemData.length })

    for (let serverData of ecosystemData) {
      try {
        serverData = {
          ...serverData,
          license: serverData.license.includes("https://")
            ? serverData.license
            : "https://spdx.org/licenses/" + serverData.license,
        }

        const validation = validate(serverData, schema)

        if (!validation.valid) {
          console.error(`Validation failed for ${serverData.identifier}:`, validation.errors)
          errorCount++
          continue
        }

        const existingServer = await prisma.mcpServer.findUnique({
          where: { identifier: serverData.identifier },
          select: { id: true, contentHash: true, installationConfig: true, tokenCount: true },
        })

        const serverToolsInfo = mcpToolsData[serverData.identifier]
        const toolsToInsert: Omit<Prisma.McpServerToolCreateManyInput, "mcpServerId">[] = Array.isArray(
          serverToolsInfo?.tools,
        )
          ? serverToolsInfo.tools.map((tool: any) => ({
              name: tool.name,
              description: tool.description || null,
              inputSchema: tool.input_schema ? JSON.stringify(tool.input_schema) : null,
              outputSchema: tool.output_schema ? JSON.stringify(tool.output_schema) : null,
              lastChecked: new Date(),
            }))
          : []

        const hashedTools: HashedTool[] = mcpToolsLoaded
          ? toolsToInsert.map((tool) => ({
              name: tool.name,
              description: tool.description ?? null,
              inputSchema: tool.inputSchema ?? null,
              outputSchema: tool.outputSchema ?? null,
            }))
          : existingServer
            ? await prisma.mcpServerTool.findMany({
                where: { mcpServerId: existingServer.id },
                select: { name: true, description: true, inputSchema: true, outputSchema: true },
              })
            : []
        const contentHash = computeContentHash(
          serverData,
          mcpInstallConfigsLoaded
            ? (mcpInstallConfigs[serverData.identifier] ?? null)
            : (existingServer?.installationConfig ?? null),
          mcpToolsLoaded ? (serverToolsInfo?.token_count ?? null) : (existingServer?.tokenCount ?? null),
          hashedTools,
        )

        if (existingServer?.contentHash === contentHash) {
          unchangedCount++
          continue
        }

        // Installation config, token count and tools are only touched when their source file loaded.
        const serverCreateData = {
          context: serverData["@context"],
          type: serverData["@type"],
          uri: serverData["@id"],
          identifier: serverData.identifier,
          name: serverData.name,
          description: serverData.description,
          codeRepository: serverData.codeRepository,
          url: serverData.url || null,
          softwareHelpUrl: serverData.softwareHelp?.url || null,
          softwareHelpName: serverData.softwareHelp?.name || null,
          datePublished: serverData.datePublished ? new Date(serverData.datePublished) : null,
          applicationCategory: serverData.applicationCategory,
          license: serverData.license || "Unknown",
          ...(mcpInstallConfigsLoaded && {
            installationConfig: mcpInstallConfigs[serverData.identifier] || Prisma.DbNull,
          }),
          ...(mcpToolsLoaded && { tokenCount: serverToolsInfo?.token_count ?? null }),
          contentHash,
          contentUpdatedAt: new Date(),
        }

        const mcpServer = await prisma.$transaction(
          async (tx) => {
            let server
            if (existingServer) {
              server = await tx.mcpServer.update({
                where: { id: existingServer.id },
                data: serverCreateData,
              })

              await tx.mcpServerAdditionalType.deleteMany({ where: { mcpServerId: server.id } })
              await tx.mcpServerMaintainer.deleteMany({ where: { mcpServerId: server.id } })
              await tx.mcpServerKeyword.deleteMany({ where: { mcpServerId: server.id } })
              await tx.mcpServerOperatingSystem.deleteMany({ where: { mcpServerId: server.id } })
              await tx.mcpServerProgrammingLanguage.deleteMany({ where: { mcpServerId: server.id } })
              await tx.mcpServerFeature.deleteMany({ where: { mcpServerId: server.id } })
              if (mcpToolsLoaded) {
                await tx.mcpServerTool.deleteMany({ where: { mcpServerId: server.id } })
              }
            } else {
              server = await tx.mcpServer.create({
                data: serverCreateData,
              })
            }

            const mcpServerId = server.id

            const additionalTypes = (serverData.additionalType ?? []).map(
              (type) => additionalTypeFromUrl(type) ?? "SoftwareSourceCode",
            )
            if (additionalTypes.length > 0) {
              await tx.mcpServerAdditionalType.createMany({
                data: additionalTypes.map((type) => ({ mcpServerId, type })),
                skipDuplicates: true,
              })
            }

            if (serverData.maintainer && serverData.maintainer.length > 0) {
              await tx.mcpServerMaintainer.createMany({
                data: serverData.maintainer.map((maintainer) => ({
                  mcpServerId,
                  type: maintainer["@type"] as "Person" | "Organization",
                  name: maintainer.name,
                  identifier: maintainer.identifier || null,
                  url: maintainer.url || null,
                })),
              })
            }

            if (serverData.keywords && serverData.keywords.length > 0) {
              await tx.mcpServerKeyword.createMany({
                data: serverData.keywords.map((keyword) => ({ mcpServerId, keyword })),
                skipDuplicates: true,
              })
            }

            const operatingSystems = knownValues(serverData.operatingSystem, operatingSystemFromLabel, serverData)
            if (operatingSystems.length > 0) {
              await tx.mcpServerOperatingSystem.createMany({
                data: operatingSystems.map((operatingSystem) => ({ mcpServerId, operatingSystem })),
                skipDuplicates: true,
              })
            }

            const languages = knownValues(serverData.programmingLanguage, programmingLanguageFromLabel, serverData)
            if (languages.length > 0) {
              await tx.mcpServerProgrammingLanguage.createMany({
                data: languages.map((programmingLanguage) => ({ mcpServerId, programmingLanguage })),
                skipDuplicates: true,
              })
            }

            if (serverData.featureList && serverData.featureList.length > 0) {
              await tx.mcpServerFeature.createMany({
                data: serverData.featureList.map((feature) => ({ mcpServerId, feature })),
                skipDuplicates: true,
              })
            }

            if (mcpToolsLoaded && toolsToInsert.length > 0) {
              await tx.mcpServerTool.createMany({
                data: toolsToInsert.map((tool) => ({ ...tool, mcpServerId })),
              })
            }

            return server
          },
          { maxWait: 10000, timeout: 60000 },
        )

        results.push({
          identifier: serverData.identifier,
          name: serverData.name,
          action: existingServer ? "updated" : "created",
          id: mcpServer.id,
        })

        processedCount++
      } catch (error) {
        console.error(`Error processing server ${serverData.identifier}:`, error)
        errorCount++
        results.push({
          identifier: serverData.identifier,
          name: serverData.name,
          action: "error",
          error: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    logger.info("Registry update completed", {
      processed: processedCount,
      unchanged: unchangedCount,
      errors: errorCount,
      total: ecosystemData.length,
    })

    const newServers = results.filter((r) => r.action === "created")
    let blueskyPostsSuccessful = 0
    let zulipPostsSuccessful = 0

    for (let i = 0; i < newServers.length; i++) {
      const server = newServers[i]

      const postText = generateMcpServerPost(server)
      const posted = await postToBluesky({ text: postText })
      if (posted) {
        blueskyPostsSuccessful++
      }

      const messageText = generateMcpServerMessage(server)
      const zulipPosted = await sendStreamMessage("biocontext-ai", "Registry updates", messageText)
      if (zulipPosted) {
        zulipPostsSuccessful++
      }

      // Add delay between iterations to avoid rate limits (except after last server)
      if (i < newServers.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }

    if (processedCount > 0) revalidateRegistry({ metrics: true })

    return createSuccessResponse({
      message: "Registry update completed",
      processed: processedCount,
      unchanged: unchangedCount,
      errors: errorCount,
      total: ecosystemData.length,
      results: results,
      lastUpdated: new Date().toISOString(),
      blueskyPostsSuccessful: blueskyPostsSuccessful,
      blueskyPostsTotal: newServers.length,
      zulipPostsSuccessful: zulipPostsSuccessful,
      zulipPostsTotal: newServers.length,
    })
  } catch (error) {
    logger.error("Registry update failed", error instanceof Error ? error : new Error(String(error)))
    return createErrorResponse(error, "Failed to update registry")
  }
}

export async function GET(request: NextRequest) {
  logger.apiRequest("GET", "/api/registry/update")

  try {
    const serverCount = await prisma.mcpServer.count()
    const latestServer = await prisma.mcpServer.findFirst({
      orderBy: { updatedAt: "desc" },
      select: { updatedAt: true, identifier: true },
    })

    return createSuccessResponse({
      totalServers: serverCount,
      lastUpdated: latestServer?.updatedAt || null,
      lastUpdatedServer: latestServer?.identifier || null,
      status: "operational",
    })
  } catch (error) {
    logger.error("Failed to get registry status", error instanceof Error ? error : new Error(String(error)))
    return createErrorResponse(error, "Failed to get registry status")
  }
}
