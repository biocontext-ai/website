"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { MessageScroller } from "@shadcn/react/message-scroller"
import { ArrowDownIcon } from "lucide-react"
import * as React from "react"

function Conversation({ className, children, ...props }: React.ComponentProps<typeof MessageScroller.Root>) {
  return (
    <MessageScroller.Provider autoScroll defaultScrollPosition="end">
      <MessageScroller.Root
        data-slot="conversation"
        className={cn("relative flex size-full min-h-0 flex-col overflow-hidden", className)}
        {...props}
      >
        {children}
      </MessageScroller.Root>
    </MessageScroller.Provider>
  )
}

function ConversationViewport({ className, ...props }: React.ComponentProps<typeof MessageScroller.Viewport>) {
  return (
    <MessageScroller.Viewport
      data-slot="conversation-viewport"
      aria-label="Conversation"
      className={cn(
        "focus-visible:ring-ring/50 size-full min-h-0 min-w-0 [scrollbar-gutter:stable] overflow-y-auto overscroll-contain outline-none focus-visible:ring-[3px] focus-visible:ring-inset data-pending-scroll:invisible",
        className,
      )}
      {...props}
    />
  )
}

function ConversationContent({ className, ...props }: React.ComponentProps<typeof MessageScroller.Content>) {
  return (
    <MessageScroller.Content
      data-slot="conversation-content"
      className={cn("flex h-max min-h-full flex-col gap-6", className)}
      {...props}
    />
  )
}

function ConversationItem({
  className,
  scrollAnchor = false,
  ...props
}: React.ComponentProps<typeof MessageScroller.Item>) {
  return (
    <MessageScroller.Item
      data-slot="conversation-item"
      scrollAnchor={scrollAnchor}
      className={cn("min-w-0 shrink-0", className)}
      {...props}
    />
  )
}

function ConversationScrollButton({ className }: { className?: string }) {
  return (
    <MessageScroller.Button
      data-slot="conversation-scroll-button"
      className={cn(
        "absolute bottom-4 left-1/2 -translate-x-1/2 transition-[translate,scale,opacity] duration-200",
        "data-[active=false]:pointer-events-none data-[active=false]:translate-y-2 data-[active=false]:scale-95 data-[active=false]:opacity-0",
        "data-[active=true]:translate-y-0 data-[active=true]:scale-100 data-[active=true]:opacity-100",
        className,
      )}
      render={<Button variant="outline" size="icon-sm" className="bg-background rounded-full shadow-md" />}
    >
      <ArrowDownIcon />
      <span className="sr-only">Scroll to latest message</span>
    </MessageScroller.Button>
  )
}

function ConversationEmptyState({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="conversation-empty-state"
      className={cn("flex min-h-full flex-col items-center justify-center gap-6 py-8", className)}
      {...props}
    />
  )
}

export {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationItem,
  ConversationScrollButton,
  ConversationViewport,
}
