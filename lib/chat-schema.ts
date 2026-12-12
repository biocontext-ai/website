import { type ChatModelProvider, DEFAULT_CHAT_MODEL, getChatModel, PROVIDER_ORDER } from "@/lib/chat-models"
import type { UIMessage } from "ai"
import { z } from "zod"

export const MAX_MCP_SERVERS = 10
export const MAX_CHAT_MESSAGES = 500
export const MAX_CHAT_BODY_BYTES = 4 * 1024 * 1024
export const MAX_PROMPT_LENGTH = 8000

const MCP_TOOL_PREFIX_PATTERN = /^m[0-9a-f]{6}_/

export const getToolDisplayName = (toolName: string): string => toolName.replace(MCP_TOOL_PREFIX_PATTERN, "")

export const CHAT_ERROR_CODES = [
  "auth_required",
  "unsupported_model",
  "missing_api_key",
  "invalid_api_key",
  "invalid_request",
  "invalid_history",
  "conversation_too_long",
  "too_many_servers",
  "rate_limited",
  "provider_rate_limited",
  "data_retention_required",
  "model_unavailable",
  "timeout",
  "provider_error",
] as const

export type ChatErrorCode = (typeof CHAT_ERROR_CODES)[number]

export interface ChatErrorPayload {
  code: ChatErrorCode
  message: string
  provider?: ChatModelProvider
}

const chatErrorPayloadSchema = z.object({
  code: z.enum(CHAT_ERROR_CODES),
  message: z.string(),
  provider: z.enum(PROVIDER_ORDER).optional(),
})

const tryParseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export const parseChatError = (error: Error | undefined | null): ChatErrorPayload | null => {
  if (!error) return null
  const parsed = chatErrorPayloadSchema.safeParse(tryParseJson(error.message))
  if (parsed.success) return parsed.data
  return {
    code: "provider_error",
    message: error.message || "Something went wrong. Please try again.",
  }
}

export interface ChatUsage {
  inputTokens?: number
  outputTokens?: number
  totalTokens?: number
  reasoningTokens?: number
  cachedInputTokens?: number
}

export interface ChatMessageMetadata {
  modelId?: string
  provider?: ChatModelProvider
  createdAt?: string
  durationMs?: number
  reasoningMs?: number
  contextTokens?: number
  finishReason?: string
  stoppedBy?: string
  usage?: ChatUsage
}

export type McpConnectionState = "connected" | "failed" | "blocked"

export interface McpServerStatus {
  name: string
  url: string
  status: McpConnectionState
  toolCount: number
  error?: string
}

export interface ChatMcpServerOption {
  name: string
  url: string
  identifier: string
  description: string
  toolCount: number
  tokenCount: number | null
}

export type ChatDataParts = {
  "mcp-status": { servers: McpServerStatus[] }
}

export type ChatUIMessage = UIMessage<ChatMessageMetadata, ChatDataParts>

const uiMessagePartSchema = z.looseObject({
  type: z.string().min(1).max(200),
})

const uiMessageSchema = z.looseObject({
  id: z.string().max(200),
  role: z.enum(["user", "assistant"]),
  parts: z.array(uiMessagePartSchema).max(1000),
})

export const chatMcpServerSchema = z.object({
  name: z.string().max(200),
  url: z.string().min(1).max(2048),
})

export const chatRequestSchema = z.object({
  messages: z.array(uiMessageSchema).min(1).max(MAX_CHAT_MESSAGES),
  mcpServers: z.array(chatMcpServerSchema).max(MAX_MCP_SERVERS).default([]),
  apiKey: z
    .string()
    .trim()
    .max(512)
    .nullish()
    .transform((key) => key || null),
  selectedModel: z
    .string()
    .max(200)
    .nullish()
    .transform((model, context) => {
      const chatModel = getChatModel(model || DEFAULT_CHAT_MODEL)
      if (!chatModel) {
        context.addIssue({ code: "custom", message: "Unsupported model" })
        return z.NEVER
      }
      return chatModel
    }),
})

export type ChatRequestBody = z.infer<typeof chatRequestSchema>

export const CONVERSATION_TOO_LONG_ERROR: ChatErrorPayload = {
  code: "conversation_too_long",
  message: "This conversation is too long. Please start a new conversation.",
}

export const getChatRequestError = (error: z.ZodError): ChatErrorPayload => {
  const issue = error.issues[0]
  const field = issue?.path[0]

  if (field === "mcpServers" && issue.code === "too_big") {
    return {
      code: "too_many_servers",
      message: `You can enable at most ${MAX_MCP_SERVERS} MCP servers at once. Please remove some servers and try again.`,
    }
  }
  if (field === "messages" && issue.code === "too_big") return CONVERSATION_TOO_LONG_ERROR
  if (field === "selectedModel") {
    return {
      code: "unsupported_model",
      message: "The selected model is not supported. Please choose a different model.",
    }
  }
  return { code: "invalid_request", message: "Invalid request format" }
}

const getUserTextLength = (message: ChatRequestBody["messages"][number]): number =>
  message.parts.reduce(
    (length, part) => length + (part.type === "text" && typeof part.text === "string" ? part.text.length : 0),
    0,
  )

export const getPromptLengthError = (messages: ChatRequestBody["messages"]): ChatErrorPayload | null => {
  const userMessageTooLong = messages.some(
    (message) => message.role === "user" && getUserTextLength(message) > MAX_PROMPT_LENGTH,
  )
  if (!userMessageTooLong) return null
  return {
    code: "invalid_request",
    message: `Messages can be at most ${MAX_PROMPT_LENGTH} characters long. Please shorten your message.`,
  }
}
