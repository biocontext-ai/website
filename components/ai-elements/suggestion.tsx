"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import * as React from "react"

function Suggestions({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="suggestions" className={cn("grid w-full gap-2 sm:grid-cols-2", className)} {...props} />
}

type SuggestionProps = Omit<React.ComponentProps<typeof Button>, "onClick" | "onSelect"> & {
  suggestion: string
  onSelect: (suggestion: string) => void
}

function Suggestion({ suggestion, onSelect, className, children, ...props }: SuggestionProps) {
  return (
    <Button
      type="button"
      variant="outline"
      className={cn(
        "h-auto min-h-11 w-full justify-start gap-3 px-3 py-2.5 text-left text-sm font-normal whitespace-normal",
        className,
      )}
      onClick={() => onSelect(suggestion)}
      {...props}
    >
      {children ?? suggestion}
    </Button>
  )
}

export { Suggestion, Suggestions }
