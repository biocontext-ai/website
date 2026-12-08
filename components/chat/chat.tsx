"use client"

import { Context } from "@/components/ai-elements/context"
import {
  Conversation,
  ConversationContent,
  ConversationItem,
  ConversationScrollButton,
  ConversationViewport,
} from "@/components/ai-elements/conversation"
import {
  PromptInput,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input"
import ApiKeyDialog from "@/components/chat/api-key-dialog"
import ChatEmptyState from "@/components/chat/chat-empty-state"
import ChatErrorCard from "@/components/chat/chat-error"
import ChatMessage from "@/components/chat/chat-message"
import ChatSettings from "@/components/chat/chat-settings"
import { ChatSidebarDesktop, ChatSidebarMobile } from "@/components/chat/chat-sidebar"
import McpServersPicker from "@/components/chat/mcp-servers-picker"
import ModelPicker from "@/components/chat/model-picker"
import { Button } from "@/components/ui/button"
import { useSession } from "@/lib/auth-client"
import { type ChatModelProvider, DEFAULT_CHAT_MODEL, getChatModel, PROVIDER_LABELS } from "@/lib/chat-models"
import { type ChatUIMessage, MAX_PROMPT_LENGTH, type McpServerStatus, parseChatError } from "@/lib/chat-schema"
import { DEFAULT_MCP_SERVERS, NEW_CONVERSATION_TITLE, useChatStore } from "@/stores/chat"
import { CHAT_STORAGE_ERROR_EVENT } from "@/stores/chat-storage"
import { useChat } from "@ai-sdk/react"
import { type ChatTransport, DefaultChatTransport } from "ai"
import { MenuIcon, MessageSquarePlusIcon, XIcon } from "lucide-react"
import Link from "next/link"
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

const CHAT_INPUT_ID = "chat-input"

const createDefaultTransport = (): ChatTransport<ChatUIMessage> =>
  new DefaultChatTransport<ChatUIMessage>({
    api: "/api/chat",
    body: () => {
      const state = useChatStore.getState()
      return {
        mcpServers: state.mcpServers,
        selectedModel: state.selectedModel,
        apiKey: state.getApiKeyForModel(state.selectedModel),
      }
    },
  })

const focusComposer = (): void => {
  if (window.matchMedia("(pointer: fine)").matches) document.getElementById(CHAT_INPUT_ID)?.focus()
}

const isOverlayOpen = (): boolean =>
  document.querySelector(
    '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]',
  ) !== null

interface ChatProps {
  name?: string
  transport?: ChatTransport<ChatUIMessage>
}

export default function Chat({ name, transport: transportOverride }: ChatProps) {
  const { data: session } = useSession()
  const sessionUserId = session?.user?.id
  const claimForUser = useChatStore((state) => state.claimForUser)

  useEffect(() => {
    if (sessionUserId) claimForUser(sessionUserId)
  }, [sessionUserId, claimForUser])

  const conversations = useChatStore((state) => state.conversations)
  const activeConversationId = useChatStore((state) => state.currentConversationId)
  const setCurrentConversation = useChatStore((state) => state.setCurrentConversation)
  const createConversation = useChatStore((state) => state.createConversation)
  const deleteConversation = useChatStore((state) => state.deleteConversation)
  const setConversationMessages = useChatStore((state) => state.setConversationMessages)
  const selectedModel = useChatStore((state) => state.selectedModel)
  const mcpServers = useChatStore((state) => state.mcpServers)

  const conversationTitle = conversations.find((c) => c.id === activeConversationId)?.title ?? NEW_CONVERSATION_TITLE
  const chatModel = getChatModel(selectedModel) ?? getChatModel(DEFAULT_CHAT_MODEL)!
  const hasProviderKey = useChatStore((state) => Boolean(state.apiKeys[chatModel.provider]))

  const transport = useMemo(() => transportOverride ?? createDefaultTransport(), [transportOverride])
  const initialMessages = useMemo(
    () => useChatStore.getState().conversations.find((c) => c.id === activeConversationId)?.messages ?? [],
    [activeConversationId],
  )

  const [serverStatuses, setServerStatuses] = useState<Record<string, McpServerStatus>>({})

  const {
    id: chatId,
    messages,
    sendMessage,
    regenerate,
    stop,
    status,
    error,
    clearError,
    experimental_queuedMessages: queuedMessages,
    experimental_removeQueuedMessage: removeQueuedMessage,
  } = useChat<ChatUIMessage>({
    id: activeConversationId,
    messages: initialMessages,
    transport,
    throttle: 50,
    experimental_queue: true,
    onData: (part) => {
      if (part.type !== "data-mcp-status") return
      setServerStatuses(Object.fromEntries(part.data.servers.map((server) => [server.url, server])))
    },
  })

  const isBusy = status === "submitted" || status === "streaming"

  useEffect(() => {
    if (status === "streaming") return
    setConversationMessages(chatId, messages)
  }, [chatId, messages, status, setConversationMessages])

  const [input, setInput] = useState("")
  const [apiKeyDialog, setApiKeyDialog] = useState<{ provider: ChatModelProvider; modelId?: string } | null>(null)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [mobileSearchFocus, setMobileSearchFocus] = useState(false)
  const desktopSearchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    focusComposer()
  }, [activeConversationId])

  const leaveCurrentConversation = () => {
    if (!isBusy) return
    void stop()
    setConversationMessages(chatId, messages)
  }

  const handleSelectConversation = (conversationId: string) => {
    setMobileSidebarOpen(false)
    if (conversationId === chatId) return
    leaveCurrentConversation()
    setServerStatuses({})
    setCurrentConversation(conversationId)
  }

  const handleNewConversation = () => {
    setMobileSidebarOpen(false)
    leaveCurrentConversation()
    setServerStatuses({})
    createConversation()
    setInput("")
    focusComposer()
  }

  const handleDeleteConversation = (conversationId: string) => {
    if (conversationId === chatId && isBusy) void stop()
    deleteConversation(conversationId)
  }

  const focusSearch = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      desktopSearchRef.current?.focus()
      desktopSearchRef.current?.select()
    } else {
      setMobileSearchFocus(true)
      setMobileSidebarOpen(true)
    }
  }

  const handleShortcut = useEffectEvent((event: KeyboardEvent) => {
    const modifier = event.metaKey || event.ctrlKey
    const key = event.key.toLowerCase()
    if (modifier && !event.shiftKey && !event.altKey && key === "k") {
      event.preventDefault()
      focusSearch()
    } else if (modifier && event.shiftKey && key === "o") {
      event.preventDefault()
      handleNewConversation()
    } else if (event.key === "Escape" && isBusy && !event.defaultPrevented && !isOverlayOpen()) {
      event.preventDefault()
      void stop()
    }
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => handleShortcut(event)
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  useEffect(() => {
    let warned = false
    const onStorageError = () => {
      if (warned) return
      warned = true
      toast.error("Your browser storage is full, so new messages are not saved. Export or delete old conversations.")
    }
    window.addEventListener(CHAT_STORAGE_ERROR_EVENT, onStorageError)
    return () => window.removeEventListener(CHAT_STORAGE_ERROR_EVENT, onStorageError)
  }, [])

  const requestProviderKey = () => setApiKeyDialog({ provider: chatModel.provider, modelId: chatModel.id })

  const send = (text: string): boolean => {
    const trimmed = text.trim()
    if (!trimmed) return false
    if (!hasProviderKey) {
      setInput(trimmed)
      requestProviderKey()
      return false
    }
    if (error) clearError()
    void sendMessage({ text: trimmed.slice(0, MAX_PROMPT_LENGTH) })
    return true
  }

  const handleSubmit = () => {
    if (send(input)) setInput("")
  }

  const handleRetry = () => {
    clearError()
    void regenerate()
  }

  const parsedError = parseChatError(error)
  const lastAssistant = messages.findLast((message) => message.role === "assistant")
  const usedTokens = lastAssistant?.metadata?.contextTokens ?? 0
  const usesKnowledgebase = mcpServers.some((server) => server.url === DEFAULT_MCP_SERVERS[0].url)
  const userName = name ?? "You"
  const lastMessageId = messages.at(-1)?.id

  const statusAnnouncement =
    status === "submitted"
      ? "Sending your message."
      : status === "streaming"
        ? "BioContextAI Chat is answering."
        : status === "ready" && lastAssistant
          ? "The answer is complete."
          : ""

  const sidebarProps = {
    onSelectConversation: handleSelectConversation,
    onNewConversation: handleNewConversation,
    onDeleteConversation: handleDeleteConversation,
  }

  return (
    <div className="flex h-[calc(100dvh-var(--header-height))] min-h-[32rem] w-full">
      <ChatSidebarDesktop {...sidebarProps} searchInputRef={desktopSearchRef} />
      <ChatSidebarMobile
        {...sidebarProps}
        open={mobileSidebarOpen}
        onOpenChange={(open) => {
          setMobileSidebarOpen(open)
          if (!open) setMobileSearchFocus(false)
        }}
        autoFocusSearch={mobileSearchFocus}
      />

      <section className="relative flex min-w-0 flex-1 flex-col" aria-labelledby="chat-heading">
        <h1 id="chat-heading" className="sr-only">
          BioContextAI Chat
        </h1>
        <div className="flex items-center gap-1 border-b px-2 py-1.5 lg:px-4">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            onClick={() => setMobileSidebarOpen(true)}
            aria-label="Show conversations"
          >
            <MenuIcon />
          </Button>
          <p className="min-w-0 flex-1 truncate px-1 text-sm font-medium">{conversationTitle}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleNewConversation}
            aria-label="New conversation"
            title="New conversation (⇧⌘O)"
            className="lg:hidden"
          >
            <MessageSquarePlusIcon />
          </Button>
          <ChatSettings onBeforeReset={leaveCurrentConversation} onCleared={() => setServerStatuses({})} />
        </div>

        {messages.length === 0 && !error ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="flex min-h-full flex-col justify-center py-6">
              <ChatEmptyState
                onSelectPrompt={send}
                usesKnowledgebase={usesKnowledgebase}
                missingKeyProvider={hasProviderKey ? null : chatModel.provider}
                onAddApiKey={requestProviderKey}
              />
            </div>
          </div>
        ) : (
          <Conversation className="flex-1">
            <ConversationViewport>
              <ConversationContent className="mx-auto w-full max-w-3xl px-4 py-6 lg:px-6">
                {messages.map((message) => (
                  <ConversationItem key={message.id} messageId={message.id} scrollAnchor={message.role === "user"}>
                    <ChatMessage
                      message={message}
                      userName={userName}
                      isStreaming={isBusy && message.id === lastMessageId && message.role === "assistant"}
                      isLast={message.id === lastMessageId}
                      isBusy={isBusy}
                      onEdit={(messageId, text) => {
                        if (error) clearError()
                        void sendMessage({ text, messageId })
                      }}
                      onRegenerate={(messageId) => {
                        if (error) clearError()
                        void regenerate({ messageId })
                      }}
                      onContinue={() => send("Please continue.")}
                    />
                  </ConversationItem>
                ))}
                {status === "submitted" && messages.at(-1)?.role === "user" && (
                  <ConversationItem messageId="pending">
                    <div className="text-muted-foreground flex items-center gap-2 text-sm" role="status">
                      <span className="flex gap-1" aria-hidden="true">
                        <span className="bg-primary size-1.5 animate-bounce rounded-full [animation-delay:-0.3s] motion-reduce:animate-none" />
                        <span className="bg-primary size-1.5 animate-bounce rounded-full [animation-delay:-0.15s] motion-reduce:animate-none" />
                        <span className="bg-primary size-1.5 animate-bounce rounded-full motion-reduce:animate-none" />
                      </span>
                      Connecting to {chatModel.name}
                      {mcpServers.length > 0 ? " and MCP servers…" : "…"}
                    </div>
                  </ConversationItem>
                )}
                {parsedError && (
                  <ConversationItem messageId="error">
                    <ChatErrorCard
                      error={parsedError}
                      fallbackProvider={chatModel.provider}
                      onRetry={handleRetry}
                      onAddApiKey={(provider) => setApiKeyDialog({ provider })}
                      onNewConversation={handleNewConversation}
                    />
                  </ConversationItem>
                )}
              </ConversationContent>
            </ConversationViewport>
            <ConversationScrollButton />
          </Conversation>
        )}

        <div className="sr-only" aria-live="polite" role="status">
          {statusAnnouncement}
        </div>

        <div className="mx-auto w-full max-w-3xl px-3 pb-2 lg:px-6">
          {!hasProviderKey && (messages.length > 0 || error) && (
            <p
              data-testid="api-key-notice"
              className="text-muted-foreground mb-2 flex flex-wrap items-center justify-center gap-x-2 text-xs"
            >
              <span>
                To send messages with {chatModel.name}, add your {PROVIDER_LABELS[chatModel.provider]} API key.
              </span>
              <Button type="button" variant="link" size="xs" className="h-auto p-0" onClick={requestProviderKey}>
                Add your key
              </Button>
            </p>
          )}

          {queuedMessages.length > 0 && (
            <ul className="mb-2 space-y-1" aria-label="Queued messages">
              {queuedMessages.map((queued) => (
                <li
                  key={queued.id}
                  className="bg-muted/60 text-muted-foreground flex items-center gap-2 rounded-md px-3 py-1.5 text-xs"
                >
                  <span className="shrink-0 font-medium">Queued</span>
                  <span className="min-w-0 flex-1 truncate">
                    {queued.parts.flatMap((part) => (part.type === "text" ? [part.text] : [])).join(" ")}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => removeQueuedMessage(queued.id)}
                    aria-label="Remove queued message"
                  >
                    <XIcon />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <PromptInput
            onSubmit={(event) => {
              event.preventDefault()
              handleSubmit()
            }}
          >
            <label htmlFor={CHAT_INPUT_ID} className="sr-only">
              Message BioContextAI Chat
            </label>
            <PromptInputTextarea
              id={CHAT_INPUT_ID}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onSubmitShortcut={handleSubmit}
              maxLength={MAX_PROMPT_LENGTH}
              placeholder={
                !hasProviderKey
                  ? `Add your ${PROVIDER_LABELS[chatModel.provider]} API key to start chatting…`
                  : isBusy
                    ? "Type to queue a follow-up…"
                    : "Ask a biomedical research question…"
              }
              aria-describedby="chat-disclaimer"
              enterKeyHint="send"
            />
            <PromptInputToolbar>
              <PromptInputTools className="flex-nowrap">
                <ModelPicker onRequestApiKey={(provider, modelId) => setApiKeyDialog({ provider, modelId })} />
                <McpServersPicker statuses={serverStatuses} />
              </PromptInputTools>
              {input.length > MAX_PROMPT_LENGTH * 0.8 && (
                <span className="text-muted-foreground text-xs tabular-nums" aria-live="polite">
                  {input.length}/{MAX_PROMPT_LENGTH}
                </span>
              )}
              {usedTokens > 0 && <Context usedTokens={usedTokens} maxTokens={chatModel.contextWindow} />}
              <PromptInputSubmit
                isStreaming={isBusy && !input.trim()}
                onStop={() => void stop()}
                disabled={!input.trim()}
              />
            </PromptInputToolbar>
          </PromptInput>

          <p id="chat-disclaimer" className="text-muted-foreground px-2 pt-2 text-center text-xs text-balance">
            For research and information only, not medical advice. Verify every answer, and do not enter personal or
            copyrighted data. By using the chat, you agree to the{" "}
            <Link href="/legal/terms" className="hover:text-primary underline">
              Terms of Service
            </Link>{" "}
            and confirm that you have read the{" "}
            <Link href="/legal/privacy" className="hover:text-primary underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/docs/knowledgebase" className="hover:text-primary underline">
              Data Sources and Licensing
            </Link>
            .{" "}
            <Link href="/legal/notice" className="hover:text-primary underline">
              Legal Notice
            </Link>
          </p>
        </div>
      </section>

      {apiKeyDialog && (
        <ApiKeyDialog
          open
          onOpenChange={(open) => !open && setApiKeyDialog(null)}
          provider={apiKeyDialog.provider}
          pendingModelId={apiKeyDialog.modelId}
        />
      )}
    </div>
  )
}
