"use client"

import {
  ModelSelector,
  ModelSelectorContent,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorInput,
  ModelSelectorItem,
  ModelSelectorList,
  ModelSelectorTrigger,
} from "@/components/ai-elements/model-selector"
import Claude from "@/components/icons/claude"
import Gemini from "@/components/icons/gemini"
import OpenAI from "@/components/icons/openai"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  CHAT_MODELS,
  type ChatModel,
  type ChatModelProvider,
  DEFAULT_CHAT_MODEL,
  formatContextWindow,
  getChatModel,
  PROVIDER_LABELS,
  PROVIDER_ORDER,
  TIER_LABELS,
} from "@/lib/chat-models"
import { cn } from "@/lib/utils"
import { useChatStore } from "@/stores/chat"
import { BrainIcon, CheckIcon, ChevronDownIcon, KeyRoundIcon, ZapIcon } from "lucide-react"
import { useState } from "react"

export function ProviderIcon({ provider, className }: { provider: ChatModelProvider; className?: string }) {
  const iconClassName = cn("size-4 shrink-0", className)
  switch (provider) {
    case "google":
      return <Gemini className={iconClassName} />
    case "anthropic":
      return <Claude className={iconClassName} />
    case "openai":
      return <OpenAI className={iconClassName} />
    case "groq":
      return <ZapIcon className={iconClassName} aria-hidden="true" />
  }
}

const BADGE_CLASS = "px-1.5 py-0 text-[0.6875rem]"

function ModelBadges({ model }: { model: ChatModel }) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      {model.recommended && (
        <Badge variant="secondary" className={BADGE_CLASS}>
          Recommended
        </Badge>
      )}
      <Badge variant="outline" className={cn(BADGE_CLASS, "font-normal")}>
        {TIER_LABELS[model.tier]}
      </Badge>
      {model.reasoning !== "none" && (
        <Badge variant="outline" className={cn(BADGE_CLASS, "gap-1 font-normal")}>
          <BrainIcon aria-hidden="true" />
          Thinking
        </Badge>
      )}
      <Badge
        variant="outline"
        className={cn(BADGE_CLASS, "font-normal")}
        title={`${model.contextWindow.toLocaleString("en-US")} token context window`}
      >
        {formatContextWindow(model.contextWindow)} context
      </Badge>
    </span>
  )
}

interface ModelPickerProps {
  onRequestApiKey: (provider: ChatModelProvider, modelId?: string) => void
}

export default function ModelPicker({ onRequestApiKey }: ModelPickerProps) {
  const [open, setOpen] = useState(false)
  const selectedModel = useChatStore((state) => state.selectedModel)
  const setSelectedModel = useChatStore((state) => state.setSelectedModel)
  const keys = useChatStore((state) => state.apiKeys)

  const currentModel = getChatModel(selectedModel) ?? getChatModel(DEFAULT_CHAT_MODEL)!
  const hasCurrentKey = Boolean(keys[currentModel.provider])

  const selectModel = (model: ChatModel) => {
    setOpen(false)
    if (!keys[model.provider]) {
      onRequestApiKey(model.provider, model.id)
      return
    }
    setSelectedModel(model.id)
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      <ModelSelector open={open} onOpenChange={setOpen}>
        <ModelSelectorTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-w-0 gap-1.5 px-2"
            aria-label={`Model: ${currentModel.name}. Change model`}
          >
            <ProviderIcon provider={currentModel.provider} />
            <span className="truncate">{currentModel.name}</span>
            <ChevronDownIcon className="text-muted-foreground hidden sm:block" aria-hidden="true" />
          </Button>
        </ModelSelectorTrigger>
        <ModelSelectorContent label="Choose a model">
          <ModelSelectorInput placeholder="Search models…" aria-label="Search models" />
          <ModelSelectorList>
            <ModelSelectorEmpty>No model matches your search.</ModelSelectorEmpty>
            {PROVIDER_ORDER.map((provider) => {
              const models = CHAT_MODELS.filter((model) => model.provider === provider)
              const hasKey = Boolean(keys[provider])
              return (
                <ModelSelectorGroup
                  key={provider}
                  heading={
                    <span className="flex items-center justify-between gap-2">
                      {PROVIDER_LABELS[provider]}
                      <span className="font-normal">{hasKey ? "Your key is saved" : "Needs your key"}</span>
                    </span>
                  }
                >
                  {models.map((model) => (
                    <ModelSelectorItem
                      key={model.id}
                      value={model.id}
                      keywords={[model.name, PROVIDER_LABELS[provider], TIER_LABELS[model.tier]]}
                      onSelect={() => selectModel(model)}
                      className="items-start gap-3 py-2"
                    >
                      <ProviderIcon provider={provider} className="mt-0.5" />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="flex items-center gap-2 font-medium">
                          {model.name}
                          {!hasKey && (
                            <KeyRoundIcon className="text-muted-foreground size-3.5" aria-label="Needs your API key" />
                          )}
                        </span>
                        <span className="text-muted-foreground text-xs">{model.description}</span>
                        <ModelBadges model={model} />
                        {model.note && <span className="text-muted-foreground text-xs italic">{model.note}</span>}
                      </span>
                      <CheckIcon
                        className={cn("mt-0.5", model.id === currentModel.id ? "opacity-100" : "opacity-0")}
                        aria-hidden="true"
                      />
                    </ModelSelectorItem>
                  ))}
                </ModelSelectorGroup>
              )
            })}
            <ModelSelectorGroup className="border-t">
              <ModelSelectorItem
                value="manage-api-key"
                onSelect={() => {
                  setOpen(false)
                  onRequestApiKey(currentModel.provider)
                }}
              >
                <KeyRoundIcon aria-hidden="true" />
                {hasCurrentKey ? "Update" : "Add"} your {PROVIDER_LABELS[currentModel.provider]} API key
              </ModelSelectorItem>
            </ModelSelectorGroup>
          </ModelSelectorList>
          <p className="text-muted-foreground border-t px-3 py-1.5 text-[0.6875rem]">
            Logos may be trademarks of their respective owners.
          </p>
        </ModelSelectorContent>
      </ModelSelector>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="text-muted-foreground"
        onClick={() => onRequestApiKey(currentModel.provider)}
        aria-label={`${hasCurrentKey ? "Update" : "Add"} your ${PROVIDER_LABELS[currentModel.provider]} API key`}
        title={hasCurrentKey ? "Using your own API key" : "Add your API key"}
      >
        <KeyRoundIcon className={hasCurrentKey ? "text-primary" : undefined} />
      </Button>
    </div>
  )
}
