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
import { cn } from "@/lib/utils"
import { CircleCheckIcon, CircleSlashIcon, CircleXIcon, LoaderCircleIcon } from "lucide-react"
import * as React from "react"

export type ToolStatus = "running" | "done" | "error" | "denied" | "interrupted"

const STATUS_LABELS: Record<ToolStatus, string> = {
  running: "Running",
  done: "Done",
  error: "Failed",
  denied: "Denied",
  interrupted: "Stopped",
}

const STATUS_ICONS: Record<ToolStatus, React.ReactNode> = {
  running: <LoaderCircleIcon className="animate-spin" />,
  done: <CircleCheckIcon className="text-primary" />,
  error: <CircleXIcon />,
  denied: <CircleSlashIcon />,
  interrupted: <CircleSlashIcon />,
}

function Tool({ className, ...props }: React.ComponentProps<typeof TraceCollapsible>) {
  return (
    <Trace data-slot="tool" className={className}>
      <TraceCollapsible {...props} />
    </Trace>
  )
}

interface ToolHeaderProps {
  status: ToolStatus
  title: string
  source?: string
  description?: string
}

function ToolHeader({ status, title, source, description }: ToolHeaderProps) {
  const statusLabel = STATUS_LABELS[status]
  return (
    <TraceCollapsibleTrigger aria-label={`${statusLabel}: ${title}${source ? ` (${source})` : ""}`}>
      <TraceLine
        data-tool-status={status}
        status={status === "running" ? "running" : status === "error" ? "error" : undefined}
      >
        <TraceIcon>{STATUS_ICONS[status]}</TraceIcon>
        <TraceTitle className="flex items-baseline gap-1">
          <span className="text-foreground min-w-16 truncate font-medium in-data-[status=error]:text-current">
            {title}
          </span>
          {source && (
            <span className="text-muted-foreground min-w-0 shrink-[100] truncate font-normal">· {source}</span>
          )}
        </TraceTitle>
        <TraceDescription>{description ?? statusLabel}</TraceDescription>
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

function ToolContent({ className, ...props }: React.ComponentProps<typeof TraceCollapsibleContent>) {
  return <TraceCollapsibleContent className={cn("flex flex-col gap-3", className)} {...props} />
}

function ToolSection({ label, className, children, ...props }: React.ComponentProps<"section"> & { label: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-1.5", className)} aria-label={label} {...props}>
      <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">{label}</p>
      {children}
    </section>
  )
}

function ToolCode({ className, children, ...props }: React.ComponentProps<"pre">) {
  return (
    <pre
      className={cn(
        "bg-muted/50 text-foreground max-h-72 overflow-auto rounded-md border p-3 font-mono text-xs leading-5 whitespace-pre-wrap",
        className,
      )}
      tabIndex={0}
      {...props}
    >
      {children}
    </pre>
  )
}

export { Tool, ToolCode, ToolContent, ToolHeader, ToolSection }
