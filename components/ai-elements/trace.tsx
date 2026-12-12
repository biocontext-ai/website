"use client"

import { cn } from "@/lib/utils"
import { ChevronRightIcon } from "lucide-react"
import { Collapsible } from "radix-ui"
import * as React from "react"

export type TraceStatus = "running" | "error"

function Trace({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="trace" className={cn("flex w-full min-w-0 flex-col gap-2", className)} {...props} />
}

function TraceLine({
  className,
  status,
  ...props
}: React.ComponentProps<"span"> & {
  status?: TraceStatus
}) {
  return (
    <span
      data-slot="trace-line"
      data-status={status}
      className={cn(
        "text-muted-foreground flex w-fit max-w-full min-w-0 items-center gap-2 text-sm transition-colors",
        "data-[status=error]:text-destructive-text",
        "data-[status=running]:*:data-[slot=trace-title]:animate-pulse motion-reduce:data-[status=running]:*:data-[slot=trace-title]:animate-none",
        className,
      )}
      {...props}
    />
  )
}

function TraceIcon({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-icon"
      aria-hidden="true"
      className={cn(
        "flex size-4 shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  )
}

function TraceTitle({ className, ...props }: React.ComponentProps<"span">) {
  return <span data-slot="trace-title" className={cn("min-w-0 truncate", className)} {...props} />
}

function TraceDescription({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="trace-description"
      className={cn("text-muted-foreground shrink-0 text-xs tabular-nums", className)}
      {...props}
    />
  )
}

function TraceCollapsible({ className, ...props }: React.ComponentProps<typeof Collapsible.Root>) {
  return (
    <Collapsible.Root
      data-slot="trace-collapsible"
      className={cn("flex w-full min-w-0 flex-col", className)}
      {...props}
    />
  )
}

function TraceCollapsibleTrigger({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Collapsible.Trigger>, "asChild">) {
  return (
    <Collapsible.Trigger
      data-slot="trace-collapsible-trigger"
      className={cn(
        "group/trace-trigger text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex w-fit max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-md text-left transition-colors outline-none focus-visible:ring-[3px]",
        "has-[[data-status=error]]:text-destructive-text",
        className,
      )}
      {...props}
    >
      {children}
      <TraceIcon className="transition-transform group-data-[state=open]/trace-trigger:rotate-90">
        <ChevronRightIcon />
      </TraceIcon>
    </Collapsible.Trigger>
  )
}

function TraceCollapsibleContent({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Collapsible.Content>, "asChild">) {
  return (
    <Collapsible.Content
      data-slot="trace-collapsible-content"
      className="data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down min-w-0 overflow-hidden"
      {...props}
    >
      <div
        className={cn(
          "text-muted-foreground mt-2 mb-1 ml-[calc(--spacing(2)-1px)] min-w-0 border-l pr-1 pl-4 leading-relaxed wrap-break-word",
          className,
        )}
      >
        {children}
      </div>
    </Collapsible.Content>
  )
}

export {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
}
