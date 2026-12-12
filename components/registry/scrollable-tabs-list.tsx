"use client"

import { TabsList } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { type ComponentProps, useCallback, useEffect, useRef, useState } from "react"

const FADE = "2rem"

function getMask(canScrollStart: boolean, canScrollEnd: boolean): string | undefined {
  if (canScrollStart && canScrollEnd) {
    return `linear-gradient(to right, transparent, black ${FADE}, black calc(100% - ${FADE}), transparent)`
  }
  if (canScrollEnd) return `linear-gradient(to right, black calc(100% - ${FADE}), transparent)`
  if (canScrollStart) return `linear-gradient(to right, transparent, black ${FADE})`
  return undefined
}

export function ScrollableTabsList({ className, children, ...props }: ComponentProps<typeof TabsList>) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: false, end: false })

  const updateEdges = useCallback(() => {
    const element = scrollRef.current
    if (!element) return
    const maxScroll = element.scrollWidth - element.clientWidth
    setEdges({ start: element.scrollLeft > 1, end: element.scrollLeft < maxScroll - 1 })
  }, [])

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    updateEdges()
    const observer = new ResizeObserver(updateEdges)
    observer.observe(element)
    return () => observer.disconnect()
  }, [updateEdges])

  const mask = getMask(edges.start, edges.end)

  return (
    <div
      ref={scrollRef}
      onScroll={updateEdges}
      className="[scrollbar-width:none] overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden"
      style={mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined}
    >
      <TabsList className={cn("w-max min-w-full", className)} {...props}>
        {children}
      </TabsList>
    </div>
  )
}
