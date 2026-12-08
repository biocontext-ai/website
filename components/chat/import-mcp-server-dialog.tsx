"use client"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MAX_MCP_SERVERS } from "@/lib/chat-schema"
import { useChatStore } from "@/stores/chat"
import { AlertTriangle, Check, Loader2, Server } from "lucide-react"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { toast } from "sonner"

interface ImportMcpServerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  presetName?: string
  presetUrl?: string
}

export default function ImportMcpServerDialog({
  open,
  onOpenChange,
  presetName = "",
  presetUrl = "",
}: ImportMcpServerDialogProps) {
  const [serverName, setServerName] = useState(presetName)
  const [serverUrl, setServerUrl] = useState(presetUrl)
  const [isImporting, setIsImporting] = useState(false)
  const router = useRouter()

  const mcpServers = useChatStore((state) => state.mcpServers)
  const addMcpServer = useChatStore((state) => state.addMcpServer)

  const handleImport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = serverName.trim()
    const trimmedUrl = serverUrl.trim()

    if (!trimmedName || !trimmedUrl) {
      toast.error("Both name and URL are required")
      return
    }

    try {
      new URL(trimmedUrl)
    } catch {
      toast.error("Please enter a valid URL")
      return
    }

    if (mcpServers.some((server) => server.name === trimmedName)) {
      toast.error("A server with this name already exists in your configuration")
      return
    }

    if (mcpServers.some((server) => server.url === trimmedUrl)) {
      toast.error("This server URL is already configured")
      return
    }

    if (mcpServers.length >= MAX_MCP_SERVERS) {
      toast.error(`You can use at most ${MAX_MCP_SERVERS} MCP servers. Please remove one first.`)
      return
    }

    setIsImporting(true)

    try {
      const response = await fetch("/api/mcp/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmedUrl }),
      })
      const validation: { valid?: boolean; reason?: string } = await response.json().catch(() => ({}))
      if (!response.ok || !validation.valid) {
        toast.error(validation.reason ?? "This server could not be verified. Please try again later.")
        return
      }

      addMcpServer({ name: trimmedName, url: trimmedUrl })

      toast.success(`Added ${trimmedName}`)
      onOpenChange(false)

      router.push("/chat")
    } catch (error) {
      console.error("Error importing server:", error)
      toast.error("Could not add the server")
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Server className="size-5" aria-hidden="true" />
            Add an MCP server to the chat
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleImport} className="space-y-4">
          <Alert variant="warning">
            <AlertTriangle />
            <AlertDescription>
              This server receives the tool requests from your conversations, which can include parts of your messages.
              Only add servers whose maintainers you trust.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="import-server-name">Name</Label>
            <Input
              id="import-server-name"
              value={serverName}
              onChange={(e) => setServerName(e.target.value)}
              placeholder="e.g., My MCP Server"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="import-server-url">URL</Label>
            <Input
              id="import-server-url"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="e.g., https://example.com/mcp"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isImporting}>
              Cancel
            </Button>
            <Button type="submit" disabled={!serverName.trim() || !serverUrl.trim() || isImporting}>
              {isImporting ? <Loader2 className="animate-spin" /> : <Check />}
              {isImporting ? "Adding…" : "Add server"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
