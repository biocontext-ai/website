import "server-only"

import { logger } from "@/lib/monitoring"
import { prisma } from "@/lib/prisma"
import type { LanguageModelUsage } from "ai"

interface ToolCallInfo {
  toolName: string
}

interface LoggedStep {
  toolCalls: ReadonlyArray<{ toolCallId: string; toolName: string }>
}

function extractToolCallsFromSteps(steps: readonly LoggedStep[]): ToolCallInfo[] {
  const toolCalls = new Map<string, ToolCallInfo>()
  for (const toolCall of steps.flatMap((step) => step.toolCalls)) {
    toolCalls.set(`${toolCall.toolCallId}_${toolCall.toolName}`, { toolName: toolCall.toolName })
  }
  return [...toolCalls.values()]
}

export interface McpToolSource {
  serverUrl: string
  toolName: string
}

async function matchToolCallsToServerIds(
  toolCalls: ToolCallInfo[],
  toolSources: Map<string, McpToolSource>,
): Promise<Array<{ toolName: string; mcpServerId: string | null }>> {
  const serverUrls = [...new Set(toolCalls.flatMap((toolCall) => toolSources.get(toolCall.toolName)?.serverUrl ?? []))]

  const servers =
    serverUrls.length > 0
      ? await prisma.mcpServer.findMany({
          where: { url: { in: serverUrls } },
          select: { id: true, url: true },
        })
      : []
  const serverIdByUrl = new Map(servers.map((server) => [server.url, server.id]))

  return toolCalls.map((toolCall) => {
    const source = toolSources.get(toolCall.toolName)
    return {
      toolName: source?.toolName ?? toolCall.toolName,
      mcpServerId: source ? (serverIdByUrl.get(source.serverUrl) ?? null) : null,
    }
  })
}

/**
 * Stores token usage and the names of the tools that were called. Message text, tool inputs and tool outputs are
 * never stored.
 */
export async function logChatMessage(
  userId: string,
  steps: readonly LoggedStep[],
  usage: LanguageModelUsage,
  toolSources: Map<string, McpToolSource>,
  modelName: string,
): Promise<void> {
  try {
    const toolCalls = extractToolCallsFromSteps(steps)
    const toolCallsWithServerIds = await matchToolCallsToServerIds(toolCalls, toolSources)

    await prisma.chatMessage.create({
      data: {
        userId,
        modelName,
        inputTokens: usage.inputTokens || 0,
        totalTokens: usage.totalTokens || 0,
        reasoningTokens: usage.outputTokenDetails?.reasoningTokens || 0,
        cachedInputTokens: usage.inputTokenDetails?.cacheReadTokens || 0,
        ...(toolCallsWithServerIds.length > 0 && {
          toolsCalls: { createMany: { data: toolCallsWithServerIds } },
        }),
      },
    })
  } catch (error) {
    logger.error("Failed to log chat message", error instanceof Error ? error : undefined)
  }
}
