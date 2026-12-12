"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { ArrowUpIcon, SquareIcon } from "lucide-react"
import * as React from "react"

function PromptInput({ className, ...props }: React.ComponentProps<"form">) {
  return (
    <form
      data-slot="prompt-input"
      className={cn(
        "bg-background border-input focus-within:border-ring focus-within:ring-ring/30 relative flex w-full flex-col rounded-2xl border shadow-sm transition-[color,box-shadow] focus-within:ring-[3px]",
        className,
      )}
      {...props}
    />
  )
}

type PromptInputTextareaProps = React.ComponentProps<"textarea"> & {
  onSubmitShortcut?: () => void
  maxRows?: number
}

function PromptInputTextarea({
  className,
  onKeyDown,
  onSubmitShortcut,
  onChange,
  maxRows = 10,
  ...props
}: PromptInputTextareaProps) {
  const ref = React.useRef<HTMLTextAreaElement>(null)

  const resize = React.useCallback(() => {
    const textarea = ref.current
    if (!textarea) return
    textarea.style.height = "auto"
    const lineHeight = Number.parseFloat(window.getComputedStyle(textarea).lineHeight) || 24
    const maxHeight = lineHeight * maxRows
    textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden"
  }, [maxRows])

  React.useLayoutEffect(resize, [resize, props.value])

  return (
    <textarea
      ref={ref}
      data-slot="prompt-input-textarea"
      rows={1}
      className={cn(
        "placeholder:text-muted-foreground w-full resize-none bg-transparent px-4 pt-3.5 pb-1 text-base leading-6 outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
        className,
      )}
      onChange={(event) => {
        onChange?.(event)
        resize()
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        if (event.defaultPrevented) return
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault()
          onSubmitShortcut?.()
        }
      }}
      {...props}
    />
  )
}

function PromptInputToolbar({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="prompt-input-toolbar"
      className={cn("flex min-w-0 items-center gap-1 px-2 pb-2", className)}
      {...props}
    />
  )
}

function PromptInputTools({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="prompt-input-tools"
      className={cn("flex min-w-0 flex-1 flex-wrap items-center gap-1", className)}
      {...props}
    />
  )
}

type PromptInputSubmitProps = Omit<React.ComponentProps<typeof Button>, "type" | "onClick"> & {
  isStreaming?: boolean
  onStop?: () => void
}

function PromptInputSubmit({ className, isStreaming = false, onStop, disabled, ...props }: PromptInputSubmitProps) {
  if (isStreaming) {
    return (
      <Button
        type="button"
        size="icon-sm"
        className={cn("shrink-0 rounded-full", className)}
        onClick={onStop}
        aria-label="Stop generating"
        title="Stop generating (Esc)"
        {...props}
      >
        <SquareIcon className="fill-current" />
      </Button>
    )
  }
  return (
    <Button
      type="submit"
      size="icon-sm"
      className={cn("shrink-0 rounded-full", className)}
      disabled={disabled}
      aria-label="Send message"
      title="Send message (Enter)"
      {...props}
    >
      <ArrowUpIcon />
    </Button>
  )
}

export { PromptInput, PromptInputSubmit, PromptInputTextarea, PromptInputToolbar, PromptInputTools }
