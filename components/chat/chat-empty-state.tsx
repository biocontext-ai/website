"use client"

import { ConversationEmptyState } from "@/components/ai-elements/conversation"
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion"
import ChatAbout from "@/components/chat/chat-about"
import { EXAMPLE_PROMPTS } from "@/components/chat/chat-examples"
import { Button } from "@/components/ui/button"
import { type ChatModelProvider, PROVIDER_LABELS, PROVIDER_ORDER } from "@/lib/chat-models"
import { ChevronDownIcon, InfoIcon, KeyRoundIcon } from "lucide-react"
import { Collapsible } from "radix-ui"

interface ChatEmptyStateProps {
  onSelectPrompt: (prompt: string) => void
  hasMcpServers: boolean
  missingKeyProvider: ChatModelProvider | null
  onAddApiKey: () => void
}

const PROVIDER_NAMES = `${PROVIDER_ORDER.slice(0, -1)
  .map((provider) => PROVIDER_LABELS[provider])
  .join(", ")} or ${PROVIDER_LABELS[PROVIDER_ORDER[PROVIDER_ORDER.length - 1]]}`

export default function ChatEmptyState({
  onSelectPrompt,
  hasMcpServers,
  missingKeyProvider,
  onAddApiKey,
}: ChatEmptyStateProps) {
  return (
    <ConversationEmptyState className="mx-auto w-full max-w-3xl px-4">
      <div className="space-y-2 text-center">
        <h2 className="text-2xl font-semibold tracking-tight">What would you like to look up?</h2>
        <p className="text-muted-foreground text-sm text-balance">
          Ask a biomedical research question. The assistant searches connected databases and shows each tool it uses.
        </p>
      </div>

      {missingKeyProvider && (
        <section
          aria-labelledby="api-key-invite-heading"
          data-testid="api-key-invite"
          className="bg-muted/40 flex w-full flex-col items-center gap-3 rounded-lg border p-4 text-center"
        >
          <h3 id="api-key-invite-heading" className="flex items-center gap-2 text-sm font-medium">
            <KeyRoundIcon className="text-muted-foreground size-4" aria-hidden="true" />
            Add your API key to start
          </h3>
          <p className="text-muted-foreground text-sm text-balance">
            The chat runs on your own account with {PROVIDER_NAMES}, so you need an API key from one of them. Your key
            stays in this browser, and our server only passes it on to the provider when you send a message.
          </p>
          <Button type="button" size="sm" onClick={onAddApiKey}>
            <KeyRoundIcon />
            Add your {PROVIDER_LABELS[missingKeyProvider]} API key
          </Button>
          <p className="text-muted-foreground text-xs">
            To use another provider, pick one of its models in the model menu below the message box.
          </p>
        </section>
      )}

      <section aria-labelledby="example-prompts-heading" className="w-full">
        <h3 id="example-prompts-heading" className="sr-only">
          Example questions
        </h3>
        <Suggestions>
          {EXAMPLE_PROMPTS.map(({ source, prompt }) => (
            <Suggestion key={prompt} suggestion={prompt} onSelect={onSelectPrompt}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-muted-foreground text-xs font-medium">{source}</span>
                <span>{prompt}</span>
              </span>
            </Suggestion>
          ))}
        </Suggestions>
        {!hasMcpServers && (
          <p data-testid="no-mcp-servers-hint" className="text-muted-foreground mt-3 text-center text-xs text-balance">
            To look these up in the databases, the assistant needs an MCP server. Use the servers button below the
            message box to add one from the registry.
          </p>
        )}
      </section>

      <Collapsible.Root className="w-full rounded-lg border">
        <Collapsible.Trigger className="group hover:bg-muted/50 focus-visible:ring-ring/50 flex w-full items-center gap-2 rounded-lg px-4 py-3 text-left text-sm font-medium outline-none focus-visible:ring-[3px]">
          <InfoIcon className="text-muted-foreground size-4" aria-hidden="true" />
          About &amp; data use
          <ChevronDownIcon
            className="text-muted-foreground ml-auto size-4 transition-transform group-data-[state=open]:rotate-180"
            aria-hidden="true"
          />
        </Collapsible.Trigger>
        <Collapsible.Content className="data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down overflow-hidden">
          <div className="px-4 pb-4">
            <ChatAbout />
          </div>
        </Collapsible.Content>
      </Collapsible.Root>
    </ConversationEmptyState>
  )
}
