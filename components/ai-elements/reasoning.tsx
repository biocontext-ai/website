"use client"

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
import { BrainIcon, LoaderCircleIcon } from "lucide-react"
import * as React from "react"

const formatSeconds = (ms: number): string => {
  const seconds = Math.max(1, Math.round(ms / 1000))
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

interface ReasoningProps {
  isStreaming: boolean
  durationMs?: number
  children?: React.ReactNode
  hasContent: boolean
}

function Reasoning({ isStreaming, durationMs, children, hasContent }: ReasoningProps) {
  const [open, setOpen] = React.useState<boolean>()

  const line = (
    <TraceLine status={isStreaming ? "running" : undefined}>
      <TraceIcon>{isStreaming ? <LoaderCircleIcon className="animate-spin" /> : <BrainIcon />}</TraceIcon>
      <TraceTitle>{isStreaming ? "Thinking" : "Thought"}</TraceTitle>
      {!isStreaming && durationMs !== undefined && durationMs > 0 && (
        <TraceDescription>for {formatSeconds(durationMs)}</TraceDescription>
      )}
    </TraceLine>
  )

  if (!hasContent) {
    return <Trace data-slot="reasoning">{line}</Trace>
  }

  return (
    <Trace data-slot="reasoning">
      <TraceCollapsible open={open ?? isStreaming} onOpenChange={setOpen}>
        <TraceCollapsibleTrigger aria-label={isStreaming ? "Thinking, show reasoning" : "Show reasoning"}>
          {line}
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="text-sm">{children}</TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

export { formatSeconds, Reasoning }
