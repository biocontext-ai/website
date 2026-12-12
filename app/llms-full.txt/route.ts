import { buildLlmsTxt } from "@/app/llms.txt/content"
import {
  BIOCONTEXT_META_KEY,
  getRegistryServerResponses,
  getSiteBaseUrl,
  serverApiUrl,
  type ServerResponse,
} from "@/lib/registry-serverjson"
import { connection } from "next/server"

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim()
}

function formatServer(entry: ServerResponse, baseUrl: string): string {
  const { server } = entry
  const meta = server._meta[BIOCONTEXT_META_KEY]
  const lines = [
    `### ${oneLine(server.title)}`,
    "",
    oneLine(meta.description),
    "",
    `- Name: \`${server.name}\`${meta.verified ? " (published in the official MCP Registry)" : ""}`,
    `- Page: ${meta.pageUrl}`,
    `- server.json: ${serverApiUrl(server.name, baseUrl)}`,
  ]
  if (server.repository) lines.push(`- Source: ${server.repository.url}`)
  for (const remote of server.remotes ?? []) lines.push(`- Remote endpoint (${remote.type}): ${remote.url}`)
  for (const pkg of server.packages ?? [])
    lines.push(`- Package: ${pkg.registryType} \`${pkg.identifier}\` (run with ${pkg.runtimeHint})`)
  if (meta.keywords.length > 0) lines.push(`- Keywords: ${meta.keywords.join(", ")}`)
  return lines.join("\n")
}

export async function GET() {
  await connection()

  const baseUrl = getSiteBaseUrl()
  const intro = buildLlmsTxt(baseUrl)

  try {
    const servers = await getRegistryServerResponses()
    const listing = servers.map((entry) => formatServer(entry, baseUrl)).join("\n\n")
    const body = `${intro}\n## All registry servers\n\nThe registry currently lists ${servers.length} servers, sorted by name.\n\n${listing}\n`
    return new Response(body, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=600, s-maxage=3600",
      },
    })
  } catch (error) {
    console.error("Error building llms-full.txt:", error)
    const body = `${intro}\n## All registry servers\n\nThe server list is temporarily unavailable. Use ${baseUrl}/api/v0.1/servers instead.\n`
    return new Response(body, {
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    })
  }
}
