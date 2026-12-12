"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { HoverCard } from "radix-ui"
import * as React from "react"

const compactNumber = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 })

interface ContextProps {
  usedTokens: number
  maxTokens: number
  children?: React.ReactNode
  className?: string
}

function Context({ usedTokens, maxTokens, children, className }: ContextProps) {
  const ratio = maxTokens > 0 ? Math.min(1, usedTokens / maxTokens) : 0
  const percent = Math.round(ratio * 1000) / 10
  const label = `${percent}% of context used`

  return (
    <HoverCard.Root openDelay={100} closeDelay={100}>
      <HoverCard.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className={cn("text-muted-foreground gap-1.5 tabular-nums", className)}
          aria-label={`${label}: ${compactNumber.format(usedTokens)} of ${compactNumber.format(maxTokens)} tokens`}
        >
          <svg viewBox="0 0 16 16" className="size-3.5 -rotate-90" aria-hidden="true">
            <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
            <circle
              cx="8"
              cy="8"
              r="6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray={`${ratio * 37.7} 37.7`}
              strokeLinecap="round"
            />
          </svg>
          {percent}%
        </Button>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          align="end"
          sideOffset={6}
          className="bg-popover text-popover-foreground data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 z-50 flex w-64 flex-col gap-3 rounded-md border p-3 shadow-md"
        >
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-medium">Context</span>
            <span className="text-muted-foreground tabular-nums">
              {compactNumber.format(usedTokens)} / {compactNumber.format(maxTokens)}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Context used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="bg-muted h-1.5 w-full overflow-hidden rounded-full"
          >
            <div className="bg-primary h-full rounded-full" style={{ width: `${ratio * 100}%` }} />
          </div>
          {children}
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  )
}

export { compactNumber, Context }
