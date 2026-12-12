"use client"

import { compactNumber } from "@/components/ai-elements/context"
import {
  Bubble,
  Message,
  MessageActions,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from "@/components/ai-elements/message"
import { Reasoning, formatSeconds } from "@/components/ai-elements/reasoning"
import { type SourceItem, Sources } from "@/components/ai-elements/sources"
import { getMessageText } from "@/components/chat/chat-export"
import { ChatMarkdown } from "@/components/chat/chat-markdown"
import { ChatTool } from "@/components/chat/chat-tool"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { getChatModel } from "@/lib/chat-models"
import { type ChatUIMessage, MAX_PROMPT_LENGTH } from "@/lib/chat-schema"
import { isToolUIPart } from "ai"
import { CheckIcon, CopyIcon, PencilIcon, PlayIcon, RefreshCcwIcon, TriangleAlertIcon } from "lucide-react"
import { useState } from "react"

function CopyMessageButton({ text }: { text: string }) {
  const { copied, copy } = useCopyToClipboard()
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={copied ? "Copied" : "Copy message"}
      title="Copy message"
      onClick={() => void copy(text)}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  )
}

interface UserMessageProps {
  message: ChatUIMessage
  userName: string
  canEdit: boolean
  onEdit: (messageId: string, text: string) => void
}

function UserMessage({ message, userName, canEdit, onEdit }: UserMessageProps) {
  const text = getMessageText(message)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(text)

  const submit = () => {
    const trimmed = draft.trim()
    if (!trimmed) return
    setEditing(false)
    if (trimmed !== text) onEdit(message.id, trimmed)
  }

  return (
    <Message align="end" data-role="user">
      <MessageContent className="gap-1">
        <MessageHeader className="sr-only">{userName} said:</MessageHeader>
        {editing ? (
          <form
            className="bg-muted flex w-full max-w-2xl flex-col gap-2 rounded-2xl p-3"
            onSubmit={(event) => {
              event.preventDefault()
              submit()
            }}
          >
            <label htmlFor={`edit-${message.id}`} className="sr-only">
              Edit your message
            </label>
            <Textarea
              id={`edit-${message.id}`}
              value={draft}
              maxLength={MAX_PROMPT_LENGTH}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault()
                  setEditing(false)
                  setDraft(text)
                } else if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  submit()
                }
              }}
              className="bg-background min-h-24 resize-y"
              autoFocus
            />
            <p className="text-muted-foreground text-xs">
              Sending the edited message replaces this answer and everything after it.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditing(false)
                  setDraft(text)
                }}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={!draft.trim()}>
                Send
              </Button>
            </div>
          </form>
        ) : (
          <Bubble>{text}</Bubble>
        )}
        {!editing && (
          <MessageFooter>
            <MessageActions>
              {canEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Edit and resend message"
                  title="Edit and resend"
                  onClick={() => {
                    setDraft(text)
                    setEditing(true)
                  }}
                >
                  <PencilIcon />
                </Button>
              )}
              <CopyMessageButton text={text} />
            </MessageActions>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  )
}

interface AssistantMessageProps {
  message: ChatUIMessage
  isStreaming: boolean
  isLast: boolean
  canRegenerate: boolean
  onRegenerate: (messageId: string) => void
  onContinue: () => void
}

function AssistantMessage({
  message,
  isStreaming,
  isLast,
  canRegenerate,
  onRegenerate,
  onContinue,
}: AssistantMessageProps) {
  const metadata = message.metadata
  const model = metadata?.modelId ? getChatModel(metadata.modelId) : undefined
  const text = getMessageText(message)
  const reasoningParts = message.parts.filter((part) => part.type === "reasoning")
  const sources: SourceItem[] = message.parts.flatMap((part) =>
    part.type === "source-url" ? [{ id: part.sourceId, url: part.url, title: part.title }] : [],
  )
  const usage = metadata?.usage
  const hitStepLimit = !isStreaming && metadata?.stoppedBy === "stop-condition"
  const refused = !isStreaming && metadata?.finishReason === "content-filter"
  const cutOff = !isStreaming && metadata?.finishReason === "length"
  const hasVisibleContent = message.parts.some(
    (part) => (part.type === "text" && part.text.trim()) || part.type === "reasoning" || isToolUIPart(part),
  )

  if (!hasVisibleContent && !isStreaming) return null

  return (
    <Message data-role="assistant" aria-busy={isStreaming}>
      <MessageContent className="gap-4">
        <MessageHeader>
          <span>BioContextAI Chat</span>
          {model && <span className="text-muted-foreground font-normal">· {model.name}</span>}
        </MessageHeader>

        {message.parts.map((part, index) => {
          if (part.type === "reasoning") {
            const running = isStreaming && part.state === "streaming"
            return (
              <Reasoning
                key={index}
                isStreaming={running}
                hasContent={part.text.trim().length > 0}
                durationMs={reasoningParts.length === 1 ? metadata?.reasoningMs : undefined}
              >
                <ChatMarkdown isStreaming={running}>{part.text}</ChatMarkdown>
              </Reasoning>
            )
          }
          if (isToolUIPart(part)) {
            return <ChatTool key={part.toolCallId} part={part} isStreaming={isStreaming} />
          }
          if (part.type === "text" && part.text) {
            return (
              <ChatMarkdown key={index} isStreaming={isStreaming && part.state === "streaming"}>
                {part.text}
              </ChatMarkdown>
            )
          }
          return null
        })}

        {!hasVisibleContent && isStreaming && (
          <p className="text-muted-foreground animate-pulse text-sm" role="status">
            Connecting to tools…
          </p>
        )}

        <Sources sources={sources} />

        {(refused || cutOff || hitStepLimit) && (
          <div className="text-muted-foreground flex flex-wrap items-center gap-2 rounded-md border border-dashed px-3 py-2 text-xs">
            <TriangleAlertIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              {refused
                ? "The model declined to answer this request."
                : cutOff
                  ? "The answer reached the maximum length and was cut off."
                  : "The assistant reached its limit of tool steps for one answer."}
            </span>
            {(hitStepLimit || cutOff) && isLast && (
              <Button type="button" size="xs" variant="outline" onClick={onContinue}>
                <PlayIcon />
                Continue
              </Button>
            )}
          </div>
        )}

        {!isStreaming && (
          <MessageFooter>
            <MessageActions>
              {text && <CopyMessageButton text={text} />}
              {canRegenerate && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label="Regenerate answer"
                  title="Regenerate"
                  onClick={() => onRegenerate(message.id)}
                >
                  <RefreshCcwIcon />
                </Button>
              )}
            </MessageActions>
            {Boolean(usage?.totalTokens || metadata?.durationMs) && (
              <span className="text-muted-foreground ml-1 tabular-nums" data-testid="message-usage">
                {usage?.totalTokens ? `${compactNumber.format(usage.totalTokens)} tokens` : ""}
                {usage?.totalTokens && metadata?.durationMs ? " · " : ""}
                {metadata?.durationMs ? formatSeconds(metadata.durationMs) : ""}
              </span>
            )}
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  )
}

interface ChatMessageProps {
  message: ChatUIMessage
  userName: string
  isStreaming: boolean
  isLast: boolean
  isBusy: boolean
  onEdit: (messageId: string, text: string) => void
  onRegenerate: (messageId: string) => void
  onContinue: () => void
}

export default function ChatMessage({
  message,
  userName,
  isStreaming,
  isLast,
  isBusy,
  onEdit,
  onRegenerate,
  onContinue,
}: ChatMessageProps) {
  if (message.role === "user") {
    return <UserMessage message={message} userName={userName} canEdit={!isBusy} onEdit={onEdit} />
  }
  return (
    <AssistantMessage
      message={message}
      isStreaming={isStreaming}
      isLast={isLast}
      canRegenerate={!isBusy}
      onRegenerate={onRegenerate}
      onContinue={onContinue}
    />
  )
}
