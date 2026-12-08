import "server-only"

import { prisma } from "@/lib/prisma"
import type { Prisma } from "@prisma/client"

export type ReadmePayload = {
  content: string
  encoding: string
  sha: string
  size: number
}

const GIT_PREFIXES = ["https://github.com/", "http://github.com/", "git@github.com:", "ssh://git@github.com/"] as const
const GL_PREFIXES = ["https://gitlab.com/", "http://gitlab.com/", "git@gitlab.com:", "ssh://git@gitlab.com/"] as const

export const MCP_SERVER_REPO_README_CRON_WHERE = {
  OR: [
    ...GIT_PREFIXES.map((p): Prisma.McpServerWhereInput => ({ codeRepository: { startsWith: p } })),
    ...GL_PREFIXES.map((p): Prisma.McpServerWhereInput => ({ codeRepository: { startsWith: p } })),
  ],
}

const MAX_STORED_README_CHARS = 512 * 1024

function capReadmeContent(content: string, encoding: string): string {
  if (content.length <= MAX_STORED_README_CHARS) return content
  const source = encoding === "base64" ? content.replace(/\s/g, "") : content
  return source.slice(0, MAX_STORED_README_CHARS)
}

export function shouldUpdateReadme(lastChecked: Date | null): boolean {
  if (!lastChecked) return true

  const twelveHoursAgo = new Date()
  twelveHoursAgo.setHours(twelveHoursAgo.getHours() - 12)

  return lastChecked < twelveHoursAgo
}

export async function persistFetchedReadme(
  mcpServerId: string,
  existingReadme: { sha: string | null } | null | undefined,
  data: ReadmePayload,
): Promise<boolean> {
  if (existingReadme?.sha === data.sha) {
    await prisma.gitHubReadme.update({
      where: { mcpServerId },
      data: { lastChecked: new Date() },
    })
    return false
  }

  const content = capReadmeContent(data.content, data.encoding)

  await prisma.gitHubReadme.upsert({
    where: { mcpServerId },
    update: {
      content,
      encoding: data.encoding,
      sha: data.sha,
      size: data.size,
      lastChecked: new Date(),
    },
    create: {
      mcpServerId,
      content,
      encoding: data.encoding,
      sha: data.sha,
      size: data.size,
      lastChecked: new Date(),
    },
  })
  return true
}
