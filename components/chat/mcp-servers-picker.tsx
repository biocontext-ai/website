"use client"

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ai-elements/command"
import { compactNumber } from "@/components/ai-elements/context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { type ChatMcpServerOption, MAX_MCP_SERVERS, type McpServerStatus } from "@/lib/chat-schema"
import { cn } from "@/lib/utils"
import { useChatStore } from "@/stores/chat"
import {
  CheckIcon,
  ExternalLinkIcon,
  PlusIcon,
  ServerIcon,
  ShieldAlertIcon,
  Trash2Icon,
  WrenchIcon,
} from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { z } from "zod"

function StatusBadge({ status }: { status?: McpServerStatus }) {
  if (!status) {
    return (
      <Badge variant="outline" className="font-normal">
        Not used yet
      </Badge>
    )
  }
  if (status.status === "connected") {
    return (
      <Badge variant="outline" className="gap-1.5 font-normal">
        <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
        Connected · {status.toolCount} {status.toolCount === 1 ? "tool" : "tools"}
      </Badge>
    )
  }
  return (
    <Badge
      variant="outline"
      className="border-destructive/50 text-destructive-text gap-1.5 font-normal"
      title={status.error}
    >
      <span className="bg-destructive size-1.5 rounded-full" aria-hidden="true" />
      {status.status === "blocked" ? "Not allowed" : "Connection failed"}
    </Badge>
  )
}

const registryServersSchema = z.array(
  z.object({
    name: z.string(),
    identifier: z.string(),
    description: z.string(),
    url: z.string(),
    toolCount: z.number(),
    tokenCount: z.number().nullable(),
  }),
)

function useRegistryServers(enabled: boolean) {
  const [servers, setServers] = useState<ChatMcpServerOption[]>([])
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle")

  useEffect(() => {
    if (!enabled || state !== "idle") return
    setState("loading")
    fetch("/api/mcp/servers")
      .then(async (response) => {
        if (!response.ok) throw new Error(`Request failed with ${response.status}`)
        setServers(registryServersSchema.parse(await response.json()))
        setState("ready")
      })
      .catch((error: unknown) => {
        console.error("Error fetching MCP servers:", error)
        setState("error")
      })
  }, [enabled, state])

  return { servers, state, retry: () => setState("idle") }
}

export default function McpServersPicker({ statuses }: { statuses: Record<string, McpServerStatus> }) {
  const [open, setOpen] = useState(false)
  const mcpServers = useChatStore((state) => state.mcpServers)
  const addMcpServer = useChatStore((state) => state.addMcpServer)
  const removeMcpServer = useChatStore((state) => state.removeMcpServer)
  const resetMcpServersToDefault = useChatStore((state) => state.resetMcpServersToDefault)
  const { servers: registryServers, state: registryState, retry } = useRegistryServers(open)

  const registryByUrl = new Map(registryServers.map((server) => [server.url, server]))
  const activeUrls = new Set(mcpServers.map((server) => server.url))
  const failedCount = mcpServers.filter((server) => {
    const status = statuses[server.url]?.status
    return status === "failed" || status === "blocked"
  }).length

  const toggleServer = (server: ChatMcpServerOption) => {
    if (activeUrls.has(server.url)) {
      removeMcpServer(server.url)
      toast.success(`Removed ${server.name}`)
      return
    }
    if (mcpServers.length >= MAX_MCP_SERVERS) {
      toast.error(`You can use at most ${MAX_MCP_SERVERS} MCP servers. Please remove one first.`)
      return
    }
    addMcpServer({ name: server.name, url: server.url })
    toast.success(`Added ${server.name}`)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground gap-1.5 px-2"
          aria-label={`MCP servers: ${mcpServers.length} enabled${failedCount > 0 ? `, ${failedCount} with problems` : ""}. Manage servers`}
        >
          <ServerIcon />
          <span className="tabular-nums">{mcpServers.length}</span>
          <span className="hidden sm:inline">{mcpServers.length === 1 ? "server" : "servers"}</span>
          {failedCount > 0 && <span className="bg-destructive size-1.5 rounded-full" aria-hidden="true" />}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[min(90dvh,48rem)] flex-col gap-4 overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ServerIcon className="size-5" aria-hidden="true" />
            MCP servers
          </DialogTitle>
          <DialogDescription>
            MCP servers give the assistant tools to query databases. Choose which ones it can use in this browser.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
          <section aria-labelledby="active-servers-heading" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 id="active-servers-heading" className="text-sm font-medium">
                Enabled ({mcpServers.length} of {MAX_MCP_SERVERS})
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => {
                  resetMcpServersToDefault()
                  toast.success("Reset to the default server")
                }}
              >
                Reset to default
              </Button>
            </div>
            {mcpServers.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No servers enabled. The assistant will answer from its own knowledge only.
              </p>
            ) : (
              <ul className="space-y-2">
                {mcpServers.map((server) => {
                  const registryEntry = registryByUrl.get(server.url)
                  const status = statuses[server.url]
                  return (
                    <li key={server.url} className="flex items-start gap-3 rounded-lg border p-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{server.name}</span>
                          <StatusBadge status={status} />
                        </div>
                        <p className="text-muted-foreground truncate font-mono text-xs">{server.url}</p>
                        {status?.error && <p className="text-destructive-text text-xs">{status.error}</p>}
                        {registryEntry && (
                          <Link
                            href={`/registry/${registryEntry.identifier}`}
                            className="text-primary inline-flex items-center gap-1 text-xs hover:underline"
                            onClick={() => setOpen(false)}
                          >
                            View in registry
                            <ExternalLinkIcon className="size-3" aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground hover:text-destructive-text"
                        onClick={() => removeMcpServer(server.url)}
                        aria-label={`Remove ${server.name}`}
                      >
                        <Trash2Icon />
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="registry-servers-heading" className="space-y-2">
            <h3 id="registry-servers-heading" className="text-sm font-medium">
              Add from the registry
            </h3>
            <Command className="rounded-lg border" label="Search MCP servers in the registry">
              <CommandInput placeholder="Search by name or topic…" aria-label="Search MCP servers" />
              <CommandList className="max-h-72">
                {registryState === "loading" && (
                  <p className="text-muted-foreground py-6 text-center text-sm">Loading servers…</p>
                )}
                {registryState === "error" && (
                  <div className="flex flex-col items-center gap-2 py-6 text-sm">
                    <p className="text-muted-foreground">The registry could not be loaded.</p>
                    <Button type="button" variant="outline" size="sm" onClick={retry}>
                      Try again
                    </Button>
                  </div>
                )}
                {registryState === "ready" && <CommandEmpty>No server matches your search.</CommandEmpty>}
                <CommandGroup>
                  {registryServers.map((server) => {
                    const active = activeUrls.has(server.url)
                    return (
                      <CommandItem
                        key={server.url}
                        value={`${server.name} ${server.identifier}`}
                        keywords={[server.description]}
                        onSelect={() => toggleServer(server)}
                        className="items-start gap-3 py-2"
                        aria-label={`${active ? "Remove" : "Add"} ${server.name}`}
                      >
                        {active ? (
                          <CheckIcon className="text-primary mt-0.5" aria-hidden="true" />
                        ) : (
                          <PlusIcon className="text-muted-foreground mt-0.5" aria-hidden="true" />
                        )}
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="font-medium">{server.name}</span>
                          <span className="text-muted-foreground line-clamp-2 text-xs">{server.description}</span>
                          <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-xs">
                            <span className="inline-flex items-center gap-1">
                              <WrenchIcon className="size-3" aria-hidden="true" />
                              {server.toolCount > 0
                                ? `${server.toolCount} ${server.toolCount === 1 ? "tool" : "tools"}`
                                : "Tools not listed"}
                            </span>
                            {server.tokenCount !== null && server.tokenCount > 0 && (
                              <span title="Approximate size of the tool descriptions sent with every message">
                                ~{compactNumber.format(server.tokenCount)} tokens of context
                              </span>
                            )}
                          </span>
                        </span>
                        <span className={cn("text-xs", active ? "text-primary" : "text-muted-foreground")}>
                          {active ? "Enabled" : "Add"}
                        </span>
                      </CommandItem>
                    )
                  })}
                </CommandGroup>
              </CommandList>
            </Command>
          </section>

          <p className="text-muted-foreground flex gap-2 text-xs">
            <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Only enable servers you trust. Each server receives the tool requests the assistant sends to it, which can
              include parts of your conversation. BioContextAI gives no warranty for third-party servers.
            </span>
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
