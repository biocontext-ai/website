import { cn } from "@/lib/utils"
import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: ReactNode
  action?: ReactNode
  headingLevel?: "h2" | "h3"
  className?: string
}

export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  headingLevel: Heading = "h2",
  className,
}: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center", className)}>
      <div className="bg-muted mb-4 flex size-12 items-center justify-center rounded-full">
        <Icon className="text-muted-foreground size-6" aria-hidden="true" />
      </div>
      <Heading className="text-lg font-semibold">{title}</Heading>
      {description && <div className="text-muted-foreground mt-2 max-w-sm text-sm leading-relaxed">{description}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
