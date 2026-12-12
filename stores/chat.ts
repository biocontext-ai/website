import {
  CHAT_DEMO_PATH,
  CHAT_DEMO_STORE_STORAGE_KEY,
  CHAT_STORE_STORAGE_KEY,
  type ChatModelProvider,
  DEFAULT_CHAT_MODEL,
  getChatModel,
  getPreferredModelId,
  PROVIDER_ORDER,
  resolveStoredModelId,
} from "@/lib/chat-models"
import { type ChatUIMessage, MAX_MCP_SERVERS } from "@/lib/chat-schema"
import { safeLocalStorage } from "@/stores/chat-storage"
import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"

export interface McpServer {
  name: string
  url: string
}

export interface Conversation {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  titleSource?: "auto" | "user"
  messages: ChatUIMessage[]
}

export type ApiKeys = Record<ChatModelProvider, string | null>

export interface ChatSettings {
  mcpServers: McpServer[]
  selectedModel: string
  apiKeys: ApiKeys
  conversations: Conversation[]
  currentConversationId: string
  ownerId: string | null
}

export interface ChatActions {
  addMcpServer: (server: McpServer) => void
  removeMcpServer: (url: string) => void

  setSelectedModel: (modelId: string) => void
  getApiKeyForModel: (modelId: string) => string | null
  setApiKeyForProvider: (provider: ChatModelProvider, key: string | null) => void

  createConversation: () => string
  deleteConversation: (conversationId: string) => void
  setCurrentConversation: (conversationId: string) => void
  updateConversationTitle: (conversationId: string, title: string) => void
  getCurrentConversation: () => Conversation | null

  setConversationMessages: (conversationId: string, messages: ChatUIMessage[]) => void
  clearMessages: () => void

  resetAllSettings: () => void
  claimForUser: (userId: string) => void
}

export type ChatStore = ChatSettings & ChatActions

export const DEFAULT_MCP_SERVERS: McpServer[] = []

const RETIRED_MCP_HOSTS = ["fastmcp.app", "mcp.biocontext.ai"]

const isRetiredMcpServer = (server: McpServer): boolean => {
  try {
    const { hostname } = new URL(server.url)
    return RETIRED_MCP_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`))
  } catch {
    return false
  }
}

export const NEW_CONVERSATION_TITLE = "New conversation"

const AUTO_TITLE_LENGTH = 80

const createNewConversation = (): Conversation => {
  const now = new Date().toISOString()
  return { id: crypto.randomUUID(), title: NEW_CONVERSATION_TITLE, createdAt: now, updatedAt: now, messages: [] }
}

const getFirstUserText = (messages: ChatUIMessage[]): string | null => {
  const firstUserMessage = messages.find((message) => message.role === "user")
  const text = firstUserMessage?.parts
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
  return text ? text : null
}

const createAutoTitle = (messages: ChatUIMessage[]): string | null => {
  const text = getFirstUserText(messages)
  if (!text) return null
  return text.length > AUTO_TITLE_LENGTH ? `${text.slice(0, AUTO_TITLE_LENGTH - 1).trimEnd()}…` : text
}

const withMessages = (conversation: Conversation, messages: ChatUIMessage[]): Conversation => {
  const autoTitle = conversation.titleSource === "user" ? null : createAutoTitle(messages)
  return {
    ...conversation,
    messages,
    updatedAt: new Date().toISOString(),
    ...(autoTitle && { title: autoTitle, titleSource: "auto" as const }),
  }
}

const EMPTY_API_KEYS: ApiKeys = { google: null, openai: null, anthropic: null, groq: null }

const createInitialState = (ownerId: string | null = null): ChatSettings => {
  const conversation = createNewConversation()
  return {
    mcpServers: DEFAULT_MCP_SERVERS,
    selectedModel: DEFAULT_CHAT_MODEL,
    apiKeys: EMPTY_API_KEYS,
    conversations: [conversation],
    currentConversationId: conversation.id,
    ownerId,
  }
}

interface LegacyConversation {
  id: string
  title?: string
  createdAt?: string
  updatedAt?: string
  titleSource?: "auto" | "user"
  messages?: ChatUIMessage[]
}

interface PersistedChatState {
  mcpServers?: McpServer[]
  selectedModel?: string
  apiKey?: string | null
  messages?: ChatUIMessage[]
  apiKeys?: Partial<ApiKeys>
  googleApiKey?: string | null
  openaiApiKey?: string | null
  anthropicApiKey?: string | null
  groqApiKey?: string | null
  conversations?: LegacyConversation[]
  currentConversationId?: string | null
  ownerId?: string | null
}

const BYOK_STORE_VERSION = 10
const STORE_VERSION = 12

const LEGACY_DEFAULT_TITLE_PATTERN = /^[A-Z][a-z]+ \d{1,2}, \d{4}\b/

const migrateConversation = (conversation: LegacyConversation): Conversation => {
  const createdAt = conversation.createdAt ?? new Date().toISOString()
  const messages = conversation.messages ?? []
  const lastMessageTime = messages
    .flatMap((message) => (message.metadata?.createdAt ? [message.metadata.createdAt] : []))
    .at(-1)
  const hasDefaultTitle = !conversation.title || LEGACY_DEFAULT_TITLE_PATTERN.test(conversation.title)
  const autoTitle = hasDefaultTitle ? createAutoTitle(messages) : null
  return {
    id: conversation.id,
    title: autoTitle ?? (hasDefaultTitle || !conversation.title ? NEW_CONVERSATION_TITLE : conversation.title),
    createdAt,
    updatedAt: conversation.updatedAt ?? lastMessageTime ?? createdAt,
    titleSource: conversation.titleSource ?? (hasDefaultTitle ? "auto" : "user"),
    messages,
  }
}

const migrateChatState = (persistedState: unknown, version: number): ChatSettings => {
  const state = (persistedState ?? {}) as PersistedChatState
  const legacyConversations =
    version <= 1
      ? [{ ...createNewConversation(), messages: state.messages ?? [] }]
      : (state.conversations ?? [createNewConversation()])
  const migratedConversations = legacyConversations.map(migrateConversation)
  const conversations = migratedConversations.length > 0 ? migratedConversations : [createNewConversation()]
  const ownerId = state.ownerId ?? null
  const keepApiKeys = version >= 8 && ownerId !== null
  const storedKeys: ApiKeys = state.apiKeys
    ? { ...EMPTY_API_KEYS, ...state.apiKeys }
    : {
        google: state.googleApiKey ?? null,
        openai: state.openaiApiKey ?? null,
        anthropic: state.anthropicApiKey ?? null,
        groq: state.groqApiKey ?? null,
      }
  const apiKeys = keepApiKeys ? storedKeys : EMPTY_API_KEYS
  const providersWithKeys = PROVIDER_ORDER.filter((provider) => apiKeys[provider])
  const storedModel = state.selectedModel ? getChatModel(resolveStoredModelId(state.selectedModel)) : undefined
  const keepStoredModel =
    storedModel !== undefined && (version >= BYOK_STORE_VERSION || apiKeys[storedModel.provider] !== null)

  return {
    mcpServers: (state.mcpServers ?? DEFAULT_MCP_SERVERS)
      .filter((server) => !isRetiredMcpServer(server))
      .slice(0, MAX_MCP_SERVERS)
      .map((server) => ({ name: server.name, url: server.url })),
    selectedModel: keepStoredModel ? storedModel.id : getPreferredModelId(providersWithKeys),
    apiKeys,
    conversations,
    currentConversationId: conversations.find((c) => c.id === state.currentConversationId)?.id ?? conversations[0].id,
    ownerId,
  }
}

const storageKey =
  typeof window !== "undefined" && window.location.pathname.startsWith(CHAT_DEMO_PATH)
    ? CHAT_DEMO_STORE_STORAGE_KEY
    : CHAT_STORE_STORAGE_KEY

export const useChatStore = create<ChatStore>()(
  persist(
    (set, get) => ({
      ...createInitialState(),

      addMcpServer: (server) =>
        set((state) =>
          state.mcpServers.length >= MAX_MCP_SERVERS || state.mcpServers.some((s) => s.url === server.url)
            ? state
            : { mcpServers: [...state.mcpServers, server] },
        ),

      removeMcpServer: (url) => set((state) => ({ mcpServers: state.mcpServers.filter((s) => s.url !== url) })),

      setSelectedModel: (modelId) => set(() => ({ selectedModel: resolveStoredModelId(modelId) })),

      getApiKeyForModel: (modelId) => {
        const model = getChatModel(modelId)
        return model ? get().apiKeys[model.provider] : null
      },

      setApiKeyForProvider: (provider, key) => set((state) => ({ apiKeys: { ...state.apiKeys, [provider]: key } })),

      createConversation: () => {
        const current = get().getCurrentConversation()
        if (current && current.messages.length === 0) {
          set(() => ({ currentConversationId: current.id }))
          return current.id
        }
        const newConversation = createNewConversation()
        set((state) => ({
          conversations: [...state.conversations, newConversation],
          currentConversationId: newConversation.id,
        }))
        return newConversation.id
      },

      deleteConversation: (conversationId) =>
        set((state) => {
          const remaining = state.conversations.filter((c) => c.id !== conversationId)
          if (state.currentConversationId !== conversationId && remaining.length > 0) {
            return { conversations: remaining }
          }
          const next =
            [...remaining].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? createNewConversation()
          return {
            conversations: remaining.length > 0 ? remaining : [next],
            currentConversationId: next.id,
          }
        }),

      setCurrentConversation: (conversationId) => set(() => ({ currentConversationId: conversationId })),

      updateConversationTitle: (conversationId, title) =>
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === conversationId ? { ...c, title, titleSource: "user" as const } : c,
          ),
        })),

      getCurrentConversation: () => {
        const state = get()
        return state.conversations.find((c) => c.id === state.currentConversationId) ?? null
      },

      setConversationMessages: (conversationId, messages) =>
        set((state) => ({
          conversations: state.conversations.map((c) => (c.id === conversationId ? withMessages(c, messages) : c)),
        })),

      clearMessages: () =>
        set((state) => ({
          conversations: state.conversations.map((c) =>
            c.id === state.currentConversationId
              ? {
                  ...c,
                  messages: [],
                  title: NEW_CONVERSATION_TITLE,
                  titleSource: undefined,
                  updatedAt: new Date().toISOString(),
                }
              : c,
          ),
        })),

      resetAllSettings: () => set((state) => createInitialState(state.ownerId)),

      claimForUser: (userId) => {
        const { ownerId, resetAllSettings } = get()
        if (ownerId === userId) return
        if (ownerId !== null) resetAllSettings()
        set(() => ({ ownerId: userId }))
      },
    }),
    {
      name: storageKey,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: ({ mcpServers, selectedModel, apiKeys, conversations, currentConversationId, ownerId }) => ({
        mcpServers,
        selectedModel,
        apiKeys,
        conversations,
        currentConversationId,
        ownerId,
      }),
      version: STORE_VERSION,
      migrate: migrateChatState,
    },
  ),
)
