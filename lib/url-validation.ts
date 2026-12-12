import { prisma } from "@/lib/prisma"
import "server-only"

export interface McpServerUrlValidation {
  valid: boolean
  reason?: string
  code?: "invalid_url" | "not_registered"
}

export async function validateMcpServerUrl(url: string): Promise<McpServerUrlValidation> {
  try {
    const parsedUrl = new URL(url)

    if (parsedUrl.protocol !== "https:") {
      return { valid: false, reason: "Only HTTPS protocol is allowed", code: "invalid_url" }
    }

    const hostname = parsedUrl.hostname.replace(/^\[|\]$/g, "")
    const isIPv4 = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)
    const isIPv6 = hostname.includes(":") && /^[0-9a-f:.]+$/i.test(hostname)

    if (isIPv4 || isIPv6) {
      return { valid: false, reason: "IP addresses are not allowed, only domain names", code: "invalid_url" }
    }

    const port = parsedUrl.port ? parseInt(parsedUrl.port) : 443

    if (port !== 443) {
      return { valid: false, reason: "Only port 443 (or no port specified) is allowed with HTTPS", code: "invalid_url" }
    }

    const normalizedUrl = parsedUrl.toString().replace(/\/$/, "")

    const serverInRegistry = await prisma.mcpServer.findFirst({
      where: {
        url: {
          in: [normalizedUrl, normalizedUrl + "/", url, url.replace(/\/$/, "")],
        },
      },
      select: {
        id: true,
        name: true,
        url: true,
      },
    })

    if (!serverInRegistry) {
      return {
        valid: false,
        reason: "URL not found in registry. Only registered MCP servers are allowed for security.",
        code: "not_registered",
      }
    }

    return { valid: true }
  } catch {
    return { valid: false, reason: "Invalid URL format", code: "invalid_url" }
  }
}
