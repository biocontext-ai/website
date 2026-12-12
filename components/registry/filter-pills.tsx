"use client"

import { Button } from "@/components/ui/button"
import { Check, FileCog, Wifi } from "lucide-react"

interface FilterPillsProps {
  hasInstallation: boolean
  isRemote: boolean
  onToggleInstallation: () => void
  onToggleRemote: () => void
}

interface FilterToggleProps {
  pressed: boolean
  onToggle: () => void
  icon: typeof Wifi
  children: React.ReactNode
}

function FilterToggle({ pressed, onToggle, icon: Icon, children }: FilterToggleProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-pressed={pressed}
      onClick={onToggle}
      className="aria-pressed:border-primary/50 aria-pressed:bg-primary/10 aria-pressed:text-primary dark:aria-pressed:bg-primary/15 rounded-full"
    >
      {pressed ? <Check aria-hidden /> : <Icon aria-hidden />}
      {children}
    </Button>
  )
}

export default function FilterPills({
  hasInstallation,
  isRemote,
  onToggleInstallation,
  onToggleRemote,
}: FilterPillsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
      <FilterToggle pressed={isRemote} onToggle={onToggleRemote} icon={Wifi}>
        Remote
      </FilterToggle>
      <FilterToggle pressed={hasInstallation} onToggle={onToggleInstallation} icon={FileCog}>
        Has mcp.json
      </FilterToggle>
    </div>
  )
}
