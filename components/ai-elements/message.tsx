import { cn } from "@/lib/utils"
import * as React from "react"

function Message({ className, align = "start", ...props }: React.ComponentProps<"div"> & { align?: "start" | "end" }) {
  return (
    <div
      data-slot="message"
      data-align={align}
      className={cn(
        "group/message relative flex w-full min-w-0 gap-2 text-sm data-[align=end]:flex-row-reverse",
        className,
      )}
      {...props}
    />
  )
}

function MessageContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-content"
      className={cn(
        "flex w-full min-w-0 flex-col gap-3 wrap-break-word group-data-[align=end]/message:items-end",
        className,
      )}
      {...props}
    />
  )
}

function MessageHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-header"
      className={cn("text-muted-foreground flex max-w-full min-w-0 items-center gap-2 text-xs font-medium", className)}
      {...props}
    />
  )
}

function MessageFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-footer"
      className={cn(
        "text-muted-foreground flex max-w-full min-w-0 flex-wrap items-center gap-1 text-xs group-data-[align=end]/message:justify-end",
        className,
      )}
      {...props}
    />
  )
}

function MessageActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-actions"
      className={cn(
        "flex items-center gap-0.5 transition-opacity",
        "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within/message:opacity-100 [@media(hover:hover)]:group-hover/message:opacity-100",
        className,
      )}
      {...props}
    />
  )
}

function Bubble({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="bubble"
      className={cn(
        "bg-muted text-foreground w-fit max-w-[min(85%,42rem)] rounded-2xl px-4 py-2.5 text-sm leading-6 whitespace-pre-wrap",
        className,
      )}
      {...props}
    />
  )
}

export { Bubble, Message, MessageActions, MessageContent, MessageFooter, MessageHeader }
