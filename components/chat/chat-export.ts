import { getChatModel } from "@/lib/chat-models"
import { type ChatUIMessage, getToolDisplayName } from "@/lib/chat-schema"
import type { Conversation } from "@/stores/chat"
import { type DynamicToolUIPart, isToolUIPart, type ToolUIPart } from "ai"

export type AnyToolPart = ToolUIPart | DynamicToolUIPart

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

const getMetadataString = (part: AnyToolPart, key: string): string | undefined => {
  const value = isRecord(part.toolMetadata) ? part.toolMetadata[key] : undefined
  return typeof value === "string" ? value : undefined
}

export const getToolName = (part: AnyToolPart): string =>
  part.type === "dynamic-tool" ? part.toolName : part.type.slice("tool-".length)

export const getToolTitle = (part: AnyToolPart): string => {
  const title = part.title ?? getMetadataString(part, "title")
  if (title) return title
  const name = getMetadataString(part, "toolName") ?? getToolDisplayName(getToolName(part))
  return name.replace(/[_-]+/g, " ").replace(/^\w/, (char) => char.toUpperCase())
}

export const getToolServerName = (part: AnyToolPart): string | undefined =>
  getMetadataString(part, "serverName") ?? getMetadataString(part, "clientName")

const fence = (value: unknown): string => {
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2)
  return ["```json", text ?? "", "```"].join("\n")
}

export const getMessageText = (message: ChatUIMessage): string =>
  message.parts
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("\n\n")
    .trim()

const messageToMarkdown = (message: ChatUIMessage): string => {
  if (message.role === "user") return `## You\n\n${getMessageText(message)}`

  const modelName = message.metadata?.modelId ? getChatModel(message.metadata.modelId)?.name : undefined
  const sections = [`## BioContextAI Chat${modelName ? ` (${modelName})` : ""}`]

  for (const part of message.parts) {
    if (part.type === "text" && part.text.trim()) {
      sections.push(part.text.trim())
    } else if (isToolUIPart(part)) {
      const serverName = getToolServerName(part)
      const server = serverName ? ` on ${serverName}` : ""
      const lines = [`<details>\n<summary>Tool call: ${getToolDisplayName(getToolName(part))}${server}</summary>\n`]
      lines.push("Input:\n", fence(part.input))
      if (part.state === "output-available") lines.push("\nOutput:\n", fence(part.output))
      if (part.state === "output-error") lines.push(`\nError: ${part.errorText}`)
      lines.push("\n</details>")
      sections.push(lines.join("\n"))
    } else if (part.type === "source-url") {
      sections.push(`Source: [${part.title ?? part.url}](${part.url})`)
    }
  }
  return sections.join("\n\n")
}

export const conversationToMarkdown = (conversation: Conversation): string => {
  const header = [
    `# ${conversation.title}`,
    "",
    `Exported from BioContextAI Chat on ${new Date().toISOString().slice(0, 10)}. Answers are for research and information only and are not medical advice.`,
  ].join("\n")
  return [header, ...conversation.messages.map(messageToMarkdown)].join("\n\n---\n\n") + "\n"
}

export const conversationToJson = (conversation: Conversation): string =>
  JSON.stringify(
    {
      format: "biocontext-chat-conversation",
      version: 1,
      exportedAt: new Date().toISOString(),
      conversation,
    },
    null,
    2,
  )

const slugify = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "conversation"

export const downloadConversation = (conversation: Conversation, format: "markdown" | "json"): void => {
  const content = format === "markdown" ? conversationToMarkdown(conversation) : conversationToJson(conversation)
  const blob = new Blob([content], { type: format === "markdown" ? "text/markdown" : "application/json" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${slugify(conversation.title)}.${format === "markdown" ? "md" : "json"}`
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
