import { type ChatModel, PROVIDER_LABELS } from "@/lib/chat-models"
import type { ChatErrorPayload } from "@/lib/chat-schema"
import { type AnthropicLanguageModelOptions, createAnthropic } from "@ai-sdk/anthropic"
import { createGoogle } from "@ai-sdk/google"
import { createGroq } from "@ai-sdk/groq"
import { createOpenAI } from "@ai-sdk/openai"
import { APICallError, type LanguageModel, streamText } from "ai"
import "server-only"

export const getErrorText = (error: unknown): string => {
  if (error instanceof Error) return error.message
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message
  }
  return ""
}

export const isTimeoutError = (error: unknown): boolean =>
  error instanceof Error && (error.name === "TimeoutError" || /timed? ?out/i.test(error.message))

export const getProviderError = (error: unknown, chatModel: ChatModel): ChatErrorPayload => {
  const provider = chatModel.provider
  const providerLabel = PROVIDER_LABELS[provider]
  const message = getErrorText(error)
  const status = APICallError.isInstance(error) ? error.statusCode : undefined

  if (isTimeoutError(error)) {
    return { code: "timeout", message: "The model took too long to answer. Please try again.", provider }
  }
  if (status === 401 || status === 403 || /api key|x-api-key|authentication/i.test(message)) {
    return {
      code: "invalid_api_key",
      message: `${providerLabel} rejected the API key. Please check the key in the model settings.`,
      provider,
    }
  }
  if (status === 429 || /rate limit|quota|resource.?exhausted/i.test(message)) {
    return {
      code: "provider_rate_limited",
      message: `${providerLabel} is rate-limiting this key right now. Please wait a moment and try again.`,
      provider,
    }
  }
  if (/retention/i.test(message)) {
    return {
      code: "data_retention_required",
      message: `${chatModel.name} needs an Anthropic organization with 30-day data retention. Please choose another model.`,
      provider,
    }
  }
  if (status === 404 || (/model/i.test(message) && /not found|does not exist|not available/i.test(message))) {
    return {
      code: "model_unavailable",
      message: `${chatModel.name} is not available for this API key. Please choose another model.`,
      provider,
    }
  }
  if (/organization must be verified/i.test(message)) {
    return {
      code: "model_unavailable",
      message: `${providerLabel} requires a verified organization for ${chatModel.name}. Please choose another model.`,
      provider,
    }
  }
  return { code: "provider_error", message: "The model could not answer this message. Please try again.", provider }
}

export const createLanguageModel = (chatModel: ChatModel, apiKey: string): LanguageModel => {
  switch (chatModel.provider) {
    case "google":
      return createGoogle({ apiKey })(chatModel.providerModelId)
    case "anthropic":
      return createAnthropic({ apiKey })(chatModel.providerModelId)
    case "openai":
      return createOpenAI({ apiKey })(chatModel.providerModelId)
    case "groq":
      return createGroq({ apiKey })(chatModel.providerModelId)
  }
}

type StreamProviderOptions = NonNullable<Parameters<typeof streamText>[0]["providerOptions"]>

export const getProviderOptions = (chatModel: ChatModel): StreamProviderOptions | undefined => {
  switch (chatModel.provider) {
    case "anthropic": {
      const thinking = {
        type: "adaptive",
        display: "summarized",
        blockBinding: { prefixMismatchBehavior: "drop_block" },
      } satisfies AnthropicLanguageModelOptions["thinking"]
      return {
        anthropic: chatModel.anthropicFallbacks ? { thinking, fallbacks: "default" } : { thinking },
      }
    }
    case "google":
      return { google: { thinkingConfig: { includeThoughts: true } } }
    default:
      return undefined
  }
}
