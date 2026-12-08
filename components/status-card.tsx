import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

interface StatusCardProps {
  icon: LucideIcon
  title: string
  description: ReactNode
  actions?: ReactNode
  tone?: "default" | "destructive"
}

export default function StatusCard({ icon: Icon, title, description, actions, tone = "default" }: StatusCardProps) {
  return (
    <div className="container mx-auto px-4 py-8">
      <Card className="mx-auto max-w-md">
        <CardHeader className="text-center">
          <div
            className={cn(
              "mx-auto mb-4 flex size-12 items-center justify-center rounded-full",
              tone === "destructive" ? "bg-destructive/10" : "bg-muted",
            )}
          >
            <Icon
              className={cn("size-6", tone === "destructive" ? "text-destructive-text" : "text-muted-foreground")}
              aria-hidden="true"
            />
          </div>
          <CardTitle asChild>
            <h1>{title}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <div className="text-muted-foreground">{description}</div>
          {actions && <div className="flex flex-col gap-2">{actions}</div>}
        </CardContent>
      </Card>
    </div>
  )
}
