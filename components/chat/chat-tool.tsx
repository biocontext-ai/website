"use client"

import { Tool, ToolCode, ToolContent, ToolHeader, ToolSection, type ToolStatus } from "@/components/ai-elements/tool"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ai-elements/trace"
import { type AnyToolPart, getToolName, getToolServerName, getToolTitle } from "@/components/chat/chat-export"
import { ChatMarkdown } from "@/components/chat/chat-markdown"
import { Button } from "@/components/ui/button"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { getToolDisplayName } from "@/lib/chat-schema"
import { CheckIcon, CopyIcon, ListChecksIcon, ListTodoIcon, LoaderCircleIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { z } from "zod"

const mcpToolOutputSchema = z.object({
  content: z
    .array(
      z.object({
        type: z.string(),
        text: z.string().optional(),
        mimeType: z.string().optional(),
        resource: z.object({ text: z.string().optional() }).optional(),
      }),
    )
    .optional(),
  structuredContent: z.unknown().optional(),
})

const todoOutputSchema = z.object({
  title: z.string().optional(),
  items: z.array(z.object({ id: z.string(), text: z.string(), completed: z.boolean() })),
})

const sequentialThinkingInputSchema = z.object({
  thought: z.string().optional(),
  stepNumber: z.number().optional(),
  totalSteps: z.number().optional(),
})

const TODO_TOOLS = new Set(["createTodoList", "setTodoState", "addTodoItem"])

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

const formatJson = (value: unknown): string => {
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2)
    } catch {
      return value
    }
  }
  return JSON.stringify(value, null, 2) ?? ""
}

const getOutputText = (output: unknown): { kind: "json" | "text"; value: string } | null => {
  if (output === undefined || output === null) return null
  if (typeof output === "string") return { kind: "text", value: output }
  if (!isRecord(output)) return { kind: "json", value: formatJson(output) }

  const parsed = mcpToolOutputSchema.safeParse(output)
  if (!parsed.success) return { kind: "json", value: formatJson(output) }
  const mcpOutput = parsed.data
  if (mcpOutput.structuredContent !== undefined && mcpOutput.structuredContent !== null) {
    return { kind: "json", value: formatJson(mcpOutput.structuredContent) }
  }
  if (mcpOutput.content) {
    const texts = mcpOutput.content.flatMap((item) => {
      if (item.type === "text" && item.text) return [item.text]
      if (item.type === "resource" && item.resource?.text) return [item.resource.text]
      if (item.type === "image") return [`[Image${item.mimeType ? ` (${item.mimeType})` : ""}]`]
      return []
    })
    if (texts.length > 0) {
      const joined = texts.join("\n\n")
      const trimmed = joined.trim()
      const looksLikeJson = trimmed.startsWith("{") || trimmed.startsWith("[")
      return looksLikeJson ? { kind: "json", value: formatJson(trimmed) } : { kind: "text", value: joined }
    }
  }
  return { kind: "json", value: formatJson(output) }
}

const getToolStatus = (part: AnyToolPart, isStreaming: boolean): ToolStatus => {
  switch (part.state) {
    case "output-available":
      return isRecord(part.output) && part.output.isError === true ? "error" : "done"
    case "output-error":
      return "error"
    case "output-denied":
      return "denied"
    case "approval-responded":
      return part.approval.approved ? (isStreaming ? "running" : "interrupted") : "denied"
    default:
      return isStreaming ? "running" : "interrupted"
  }
}

const useElapsedSeconds = (running: boolean): number => {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (!running) return
    const startedAt = Date.now()
    const interval = window.setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => {
      window.clearInterval(interval)
      setElapsed(0)
    }
  }, [running])
  return elapsed
}

function CopyButton({ getText, label }: { getText: () => string; label: string }) {
  const { copied, copy } = useCopyToClipboard()
  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      className="text-muted-foreground w-fit"
      onClick={() => void copy(getText())}
    >
      {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      {copied ? "Copied" : label}
    </Button>
  )
}

function SequentialThinkingLine({ part, isStreaming }: { part: AnyToolPart; isStreaming: boolean }) {
  const parsedInput = sequentialThinkingInputSchema.safeParse(part.input)
  const input = parsedInput.success ? parsedInput.data : {}
  const running = getToolStatus(part, isStreaming) === "running"
  const step = input.stepNumber && input.totalSteps ? `Step ${input.stepNumber} of ${input.totalSteps}` : undefined

  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine status={running ? "running" : undefined}>
            <TraceIcon>{running ? <LoaderCircleIcon className="animate-spin" /> : <ListChecksIcon />}</TraceIcon>
            <TraceTitle>{running ? "Planning" : "Planned"}</TraceTitle>
            {step && <TraceDescription>{step}</TraceDescription>}
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="text-sm whitespace-pre-wrap">{input.thought ?? ""}</TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

function TodoListCard({ part, isStreaming }: { part: AnyToolPart; isStreaming: boolean }) {
  const status = getToolStatus(part, isStreaming)
  const parsedOutput = part.state === "output-available" ? todoOutputSchema.safeParse(part.output) : undefined
  const output = parsedOutput?.success ? parsedOutput.data : undefined
  const items = output?.items ?? []
  const completed = items.filter((item) => item.completed).length

  if (status !== "done" || items.length === 0) {
    return (
      <Tool>
        <ToolHeader status={status} title="Updating the to-do list" />
        <ToolContent>
          {part.state === "output-error" ? (
            <ToolCode>{part.errorText}</ToolCode>
          ) : (
            <ToolCode>{formatJson(part.input)}</ToolCode>
          )}
        </ToolContent>
      </Tool>
    )
  }

  return (
    <Trace>
      <TraceCollapsible defaultOpen>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon>
              <ListTodoIcon />
            </TraceIcon>
            <TraceTitle className="text-foreground font-medium">{output?.title || "To-do list"}</TraceTitle>
            <TraceDescription>
              {completed} of {items.length} done
            </TraceDescription>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <ul className="flex flex-col gap-1" aria-label={output?.title || "To-do list"}>
            {items.map((item) => (
              <li key={item.id} className="flex items-start gap-2 text-sm">
                <span
                  aria-hidden="true"
                  className={
                    item.completed
                      ? "bg-primary text-primary-foreground mt-0.5 flex size-4 shrink-0 items-center justify-center rounded"
                      : "border-muted-foreground/50 mt-0.5 size-4 shrink-0 rounded border-2"
                  }
                >
                  {item.completed && <CheckIcon className="size-3" />}
                </span>
                <span className={item.completed ? "text-muted-foreground line-through" : "text-foreground"}>
                  {item.text}
                  <span className="sr-only">{item.completed ? " (done)" : " (open)"}</span>
                </span>
              </li>
            ))}
          </ul>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

export function ChatTool({ part, isStreaming }: { part: AnyToolPart; isStreaming: boolean }) {
  const toolName = getToolName(part)
  const status = getToolStatus(part, isStreaming)
  const elapsed = useElapsedSeconds(status === "running")

  if (toolName === "sequentialThinking") return <SequentialThinkingLine part={part} isStreaming={isStreaming} />
  if (TODO_TOOLS.has(toolName)) return <TodoListCard part={part} isStreaming={isStreaming} />

  const title = getToolTitle(part)
  const serverName = getToolServerName(part)
  const output = part.state === "output-available" ? getOutputText(part.output) : null
  const hasInput = part.input !== undefined && !(isRecord(part.input) && Object.keys(part.input).length === 0)
  const description =
    status === "running"
      ? elapsed > 0
        ? `Running · ${elapsed}s`
        : "Running"
      : status === "interrupted"
        ? "Stopped"
        : undefined

  return (
    <Tool data-testid="tool-call" data-tool-name={toolName}>
      <ToolHeader status={status} title={title} source={serverName} description={description} />
      <ToolContent>
        {hasInput && (
          <ToolSection label="Input">
            <ToolCode>{formatJson(part.input)}</ToolCode>
          </ToolSection>
        )}
        {part.state === "output-error" && (
          <ToolSection label="Error">
            <ToolCode className="text-destructive-text">{part.errorText}</ToolCode>
          </ToolSection>
        )}
        {output && (
          <ToolSection label={status === "error" ? "Error" : "Output"}>
            {output.kind === "text" && output.value.length < 20_000 ? (
              <div className="bg-muted/50 max-h-72 overflow-auto rounded-md border p-3">
                <ChatMarkdown>{output.value}</ChatMarkdown>
              </div>
            ) : (
              <ToolCode>{output.value}</ToolCode>
            )}
          </ToolSection>
        )}
        {status === "running" && !hasInput && <p className="text-sm">Waiting for the tool to start…</p>}
        {(hasInput || output) && (
          <CopyButton
            label="Copy input and output"
            getText={() =>
              JSON.stringify(
                {
                  server: serverName,
                  tool: getToolDisplayName(toolName),
                  input: part.input,
                  ...(part.state === "output-available" && { output: part.output }),
                  ...(part.state === "output-error" && { error: part.errorText }),
                },
                null,
                2,
              )
            }
          />
        )}
      </ToolContent>
    </Tool>
  )
}
