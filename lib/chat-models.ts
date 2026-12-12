export const PROVIDER_ORDER = ["google", "anthropic", "openai", "groq"] as const

export type ChatModelProvider = (typeof PROVIDER_ORDER)[number]

export type ChatReasoningLevel = "none" | "low" | "medium" | "high"

export type ChatModelTier = "fast" | "balanced" | "flagship"

export interface ChatModel {
  id: string
  name: string
  provider: ChatModelProvider
  providerModelId: string
  description: string
  reasoning: ChatReasoningLevel
  contextWindow: number
  tier: ChatModelTier
  recommended?: boolean
  note?: string
  anthropicFallbacks?: boolean
}

export const DEFAULT_CHAT_MODEL = "claude-opus-5-5"

export const CHAT_STORE_STORAGE_KEY = "biocontext-chat-store"
export const CHAT_DEMO_STORE_STORAGE_KEY = "biocontext-chat-demo-store"
export const CHAT_DEMO_PATH = "/chat/demo"

export const PROVIDER_LABELS: Record<ChatModelProvider, string> = {
  google: "Google",
  anthropic: "Anthropic",
  openai: "OpenAI",
  groq: "Groq",
}

export const API_KEY_PLACEHOLDERS: Record<ChatModelProvider, string> = {
  google: "AIza...",
  anthropic: "sk-ant-...",
  openai: "sk-...",
  groq: "gsk_...",
}

export const TIER_LABELS: Record<ChatModelTier, string> = {
  fast: "Fast",
  balanced: "Balanced",
  flagship: "Most capable",
}

export const CHAT_MODELS: readonly ChatModel[] = [
  {
    id: "gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    provider: "google",
    providerModelId: "gemini-4-hydrogen",
    description: "Fast and inexpensive Google model.",
    reasoning: "low",
    contextWindow: 1_048_576,
    tier: "fast",
  },
  {
    id: "gemini-4-carbon",
    name: "Gemini 4 Carbon",
    provider: "google",
    providerModelId: "gemini-4-carbon",
    description: "Google's strongest reasoning model.",
    reasoning: "medium",
    contextWindow: 1_048_576,
    tier: "flagship",
  },
  {
    id: "claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    provider: "anthropic",
    providerModelId: "claude-haiku-5-5",
    description: "Fastest and cheapest Anthropic model.",
    reasoning: "low",
    contextWindow: 1_000_000,
    tier: "fast",
  },
  {
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
    provider: "anthropic",
    providerModelId: "claude-sonnet-5-5",
    description: "Good balance of speed and capability.",
    reasoning: "low",
    contextWindow: 1_000_000,
    tier: "balanced",
    anthropicFallbacks: true,
  },
  {
    id: "claude-opus-5-5",
    name: "Claude Opus 5.5",
    provider: "anthropic",
    providerModelId: "claude-opus-5-5",
    description: "Recommended Anthropic model for most research questions.",
    reasoning: "medium",
    contextWindow: 1_000_000,
    tier: "flagship",
    recommended: true,
    anthropicFallbacks: true,
  },
  {
    id: "claude-fable-5-2",
    name: "Claude Fable 5.2",
    provider: "anthropic",
    providerModelId: "claude-fable-5-2",
    description: "Most capable Anthropic model, at the highest cost.",
    reasoning: "high",
    contextWindow: 1_000_000,
    tier: "flagship",
    note: "Your Anthropic organization must keep data for 30 days. Organizations with zero data retention cannot use this model.",
    anthropicFallbacks: true,
  },
  {
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    provider: "openai",
    providerModelId: "gpt-6-luna",
    description: "Cheapest OpenAI model.",
    reasoning: "none",
    contextWindow: 1_050_000,
    tier: "fast",
  },
  {
    id: "gpt-6.1-terra",
    name: "GPT-6.1 Terra",
    provider: "openai",
    providerModelId: "gpt-6.1-terra",
    description: "Fast OpenAI model.",
    reasoning: "low",
    contextWindow: 1_050_000,
    tier: "fast",
  },
  {
    id: "gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    provider: "openai",
    providerModelId: "gpt-6.2-sol",
    description: "Balanced OpenAI model.",
    reasoning: "low",
    contextWindow: 1_050_000,
    tier: "balanced",
  },
  {
    id: "gpt-6.2-astra",
    name: "GPT-6.2 Astra",
    provider: "openai",
    providerModelId: "gpt-6.2-astra",
    description: "Most capable OpenAI model.",
    reasoning: "medium",
    contextWindow: 1_050_000,
    tier: "flagship",
  },
  {
    id: "groq-openai/gpt-oss-20b",
    name: "GPT OSS 20B (Groq)",
    provider: "groq",
    providerModelId: "openai/gpt-oss-20b",
    description: "Open-weight model with very fast inference on Groq.",
    reasoning: "low",
    contextWindow: 131_072,
    tier: "fast",
  },
  {
    id: "groq-openai/gpt-oss-120b",
    name: "GPT OSS 120B (Groq)",
    provider: "groq",
    providerModelId: "openai/gpt-oss-120b",
    description: "Larger open-weight model with fast inference on Groq.",
    reasoning: "medium",
    contextWindow: 131_072,
    tier: "balanced",
  },
]

export const LEGACY_MODEL_MAP: Readonly<Record<string, string>> = {
  "gemini-3.8-flash": "gemini-4-hydrogen",
  "claude-fable-5-1": "claude-fable-5-2",
  "gpt-6-astra": "gpt-6.2-astra",
  "gpt-6.1-sol": "gpt-6.2-sol",
}

export const getChatModel = (modelId: string): ChatModel | undefined =>
  CHAT_MODELS.find((model) => model.id === modelId)

const isSupportedChatModel = (modelId: string): boolean => getChatModel(modelId) !== undefined

export const resolveStoredModelId = (modelId: string | null | undefined): string => {
  if (!modelId) return DEFAULT_CHAT_MODEL
  const mapped = LEGACY_MODEL_MAP[modelId] ?? modelId
  return isSupportedChatModel(mapped) ? mapped : DEFAULT_CHAT_MODEL
}

export const getPreferredModelId = (providersWithKeys: readonly ChatModelProvider[]): string => {
  const defaultProvider = getChatModel(DEFAULT_CHAT_MODEL)?.provider
  if (defaultProvider && providersWithKeys.includes(defaultProvider)) return DEFAULT_CHAT_MODEL
  const provider = PROVIDER_ORDER.find((candidate) => providersWithKeys.includes(candidate))
  if (!provider) return DEFAULT_CHAT_MODEL
  const models = CHAT_MODELS.filter((model) => model.provider === provider)
  return (models.find((model) => model.recommended) ?? models[0]).id
}

export const formatContextWindow = (tokens: number): string =>
  tokens >= 1_000_000 ? `${Math.round(tokens / 100_000) / 10}M` : `${Math.round(tokens / 1000)}K`
