"use client"

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { usePathname, useSearchParams } from "next/navigation"
import { type ReactNode } from "react"

interface ServerTabsProps {
  hasTools: boolean
  toolsCount?: number
  reviewsCount: number
  children: ReactNode
}

function TabCount({ count }: { count: number }) {
  return (
    <span className="bg-muted-foreground/15 text-muted-foreground rounded-full px-1.5 py-px text-xs font-medium tabular-nums">
      {count}
    </span>
  )
}

export function ServerTabs({ hasTools, toolsCount, reviewsCount, children }: ServerTabsProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get("tab")
  const activeTab = tabParam === "reviews" || (hasTools && tabParam === "tools") ? tabParam : "readme"

  const handleTabChange = (value: string) => {
    const newSearchParams = new URLSearchParams(searchParams.toString())

    if (value === "readme") {
      newSearchParams.delete("tab")
    } else {
      newSearchParams.set("tab", value)
    }

    const query = newSearchParams.toString()
    window.history.pushState(null, "", query ? `${pathname}?${query}` : pathname)
  }

  const gridCols = hasTools ? "grid-cols-3" : "grid-cols-2"

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
      <TabsList className={`grid h-10 w-full ${gridCols}`}>
        <TabsTrigger value="readme">README</TabsTrigger>
        {hasTools && (
          <TabsTrigger value="tools">
            Tools
            {toolsCount !== undefined && toolsCount > 0 && <TabCount count={toolsCount} />}
          </TabsTrigger>
        )}
        <TabsTrigger value="reviews">
          Reviews
          {reviewsCount > 0 && <TabCount count={reviewsCount} />}
        </TabsTrigger>
      </TabsList>
      {children}
    </Tabs>
  )
}
