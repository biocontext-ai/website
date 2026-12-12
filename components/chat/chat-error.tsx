"use client"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { type ChatModelProvider, PROVIDER_LABELS } from "@/lib/chat-models"
import type { ChatErrorPayload } from "@/lib/chat-schema"
import { CircleAlertIcon, KeyRoundIcon, MessageSquarePlusIcon, RotateCcwIcon } from "lucide-react"
import Link from "next/link"

const ERROR_TITLES: Partial<Record<ChatErrorPayload["code"], string>> = {
  auth_required: "Please sign in again",
  missing_api_key: "This model needs your API key",
  invalid_api_key: "The API key was rejected",
  conversation_too_long: "This conversation is too long",
  invalid_history: "This conversation cannot be continued",
  rate_limited: "Too many messages",
  provider_rate_limited: "The provider is busy",
  data_retention_required: "This model is not available for your account",
  model_unavailable: "This model is not available",
  timeout: "The answer took too long",
}

interface ChatErrorCardProps {
  error: ChatErrorPayload
  fallbackProvider: ChatModelProvider
  onRetry: () => void
  onAddApiKey: (provider: ChatModelProvider) => void
  onNewConversation: () => void
}

export default function ChatErrorCard({
  error,
  fallbackProvider,
  onRetry,
  onAddApiKey,
  onNewConversation,
}: ChatErrorCardProps) {
  const provider = error.provider ?? fallbackProvider
  const needsKey = error.code === "missing_api_key" || error.code === "invalid_api_key"
  const needsNewConversation = error.code === "conversation_too_long" || error.code === "invalid_history"
  const canRetry = !needsNewConversation && error.code !== "auth_required"

  return (
    <Alert variant="destructive" data-testid="chat-error" data-error-code={error.code}>
      <CircleAlertIcon />
      <AlertTitle>{ERROR_TITLES[error.code] ?? "The answer failed"}</AlertTitle>
      <AlertDescription>{error.message}</AlertDescription>
      <div className="col-start-2 mt-2 flex flex-wrap gap-2">
        {needsKey && (
          <Button type="button" size="sm" onClick={() => onAddApiKey(provider)}>
            <KeyRoundIcon />
            {error.code === "invalid_api_key" ? "Update" : "Add"} your {PROVIDER_LABELS[provider]} key
          </Button>
        )}
        {needsNewConversation && (
          <Button type="button" size="sm" onClick={onNewConversation}>
            <MessageSquarePlusIcon />
            Start a new conversation
          </Button>
        )}
        {error.code === "auth_required" && (
          <Button asChild size="sm">
            <Link href="/signin?callbackUrl=/chat">Sign in</Link>
          </Button>
        )}
        {canRetry && (
          <Button type="button" size="sm" variant={needsKey ? "outline" : "default"} onClick={onRetry}>
            <RotateCcwIcon />
            Retry
          </Button>
        )}
      </div>
    </Alert>
  )
}
