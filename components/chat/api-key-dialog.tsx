"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  API_KEY_PLACEHOLDERS,
  type ChatModelProvider,
  getChatModel,
  getPreferredModelId,
  PROVIDER_LABELS,
  PROVIDER_ORDER,
} from "@/lib/chat-models"
import { useChatStore } from "@/stores/chat"
import { KeyRoundIcon, ShieldAlertIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

interface ApiKeyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  provider: ChatModelProvider
  pendingModelId?: string
}

export default function ApiKeyDialog({ open, onOpenChange, provider, pendingModelId }: ApiKeyDialogProps) {
  const apiKeys = useChatStore((state) => state.apiKeys)
  const existingKey = apiKeys[provider]
  const selectedModel = useChatStore((state) => state.selectedModel)
  const setApiKeyForProvider = useChatStore((state) => state.setApiKeyForProvider)
  const setSelectedModel = useChatStore((state) => state.setSelectedModel)
  const [value, setValue] = useState("")

  const providerLabel = PROVIDER_LABELS[provider]
  const pendingModel = pendingModelId ? getChatModel(pendingModelId) : undefined

  const close = () => {
    setValue("")
    onOpenChange(false)
  }

  const save = () => {
    const key = value.trim()
    if (!key) return
    setApiKeyForProvider(provider, key)
    if (pendingModel) setSelectedModel(pendingModel.id)
    toast.success(`${providerLabel} API key ${existingKey ? "updated" : "saved"} in this browser`)
    close()
  }

  const remove = () => {
    setApiKeyForProvider(provider, null)
    const otherProvidersWithKeys = PROVIDER_ORDER.filter((candidate) => candidate !== provider && apiKeys[candidate])
    if (getChatModel(selectedModel)?.provider === provider && otherProvidersWithKeys.length > 0) {
      const nextModelId = getPreferredModelId(otherProvidersWithKeys)
      setSelectedModel(nextModelId)
      toast.success(`${providerLabel} API key removed. Switched to ${getChatModel(nextModelId)?.name}.`)
    } else {
      toast.success(`${providerLabel} API key removed`)
    }
    close()
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRoundIcon className="size-5" aria-hidden="true" />
            {existingKey ? `Update your ${providerLabel} API key` : `Add your ${providerLabel} API key`}
          </DialogTitle>
          <DialogDescription>
            {pendingModel
              ? `${pendingModel.name} runs on your ${providerLabel} account, which pays for every message you send with this key.`
              : `Your ${providerLabel} account pays for every message you send with this key.`}
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="chat-api-key">{providerLabel} API key</Label>
            <Input
              id="chat-api-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={existingKey ? "Enter a new key to replace the saved one" : API_KEY_PLACEHOLDERS[provider]}
              className="font-mono"
            />
            <p className="text-muted-foreground text-xs">
              Your key stays in this browser. Our server passes it on to {providerLabel} with each message and does not
              store it.
            </p>
          </div>

          <Alert>
            <ShieldAlertIcon aria-hidden="true" />
            <AlertDescription>
              <ul className="list-disc space-y-1 pl-4 text-xs">
                <li>Please use a dedicated key with a spending limit in your {providerLabel} account.</li>
                <li>
                  Your messages are processed by BioContextAI, its subcontractors and {providerLabel}, under your
                  agreement with {providerLabel}.
                </li>
              </ul>
            </AlertDescription>
          </Alert>

          {pendingModel?.note && <p className="text-muted-foreground text-xs">{pendingModel.note}</p>}

          <DialogFooter className="gap-2 sm:justify-between">
            {existingKey ? (
              <Button type="button" variant="destructive" onClick={remove}>
                Remove key
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={close}>
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={!value.trim()}>
              {pendingModel ? `Save and use ${pendingModel.name}` : "Save key"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
