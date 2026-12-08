"use client"

import { Command } from "@/components/ai-elements/command"
import { cn } from "@/lib/utils"
import { Popover } from "radix-ui"
import * as React from "react"

function ModelSelector(props: React.ComponentProps<typeof Popover.Root>) {
  return <Popover.Root data-slot="model-selector" {...props} />
}

function ModelSelectorTrigger(props: React.ComponentProps<typeof Popover.Trigger>) {
  return <Popover.Trigger data-slot="model-selector-trigger" {...props} />
}

function ModelSelectorContent({
  className,
  children,
  label,
  ...props
}: React.ComponentProps<typeof Popover.Content> & { label: string }) {
  return (
    <Popover.Portal>
      <Popover.Content
        data-slot="model-selector-content"
        align="start"
        sideOffset={6}
        collisionPadding={16}
        className={cn(
          "bg-popover text-popover-foreground data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 z-50 w-[min(26rem,calc(100vw-2rem))] origin-(--radix-popover-content-transform-origin) overflow-hidden rounded-lg border p-0 shadow-lg outline-hidden",
          className,
        )}
        {...props}
      >
        <Command label={label}>{children}</Command>
      </Popover.Content>
    </Popover.Portal>
  )
}

export {
  CommandEmpty as ModelSelectorEmpty,
  CommandGroup as ModelSelectorGroup,
  CommandInput as ModelSelectorInput,
  CommandItem as ModelSelectorItem,
  CommandList as ModelSelectorList,
} from "@/components/ai-elements/command"
export { ModelSelector, ModelSelectorContent, ModelSelectorTrigger }
