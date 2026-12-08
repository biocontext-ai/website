"use client"

import { cn } from "@/lib/utils"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

interface TocHeading {
  id: string
  text: string
  level: 2 | 3
}

const ACTIVE_OFFSET_PX = 120

export default function OnThisPage({ containerId }: { containerId: string }) {
  const pathname = usePathname()
  const [headings, setHeadings] = useState<TocHeading[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    const container = document.getElementById(containerId)
    if (!container) return

    let elements: HTMLHeadingElement[] = []
    let frame = 0

    const updateActive = () => {
      frame = 0
      if (elements.length === 0) {
        setActiveId(null)
        return
      }
      let current = elements[0].id
      for (const el of elements) {
        if (el.getBoundingClientRect().top > ACTIVE_OFFSET_PX) break
        current = el.id
      }
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      setActiveId(atBottom ? elements[elements.length - 1].id : current)
    }

    const collect = () => {
      elements = Array.from(container.querySelectorAll<HTMLHeadingElement>("h2[id], h3[id]")).filter(
        (el) => el.id && el.checkVisibility(),
      )
      setHeadings((previous) => {
        const next = elements.map((el) => ({
          id: el.id,
          text: el.textContent?.trim() ?? "",
          level: el.tagName === "H2" ? (2 as const) : (3 as const),
        }))
        const unchanged =
          previous.length === next.length &&
          previous.every((h, i) => h.id === next[i].id && h.text === next[i].text && h.level === next[i].level)
        return unchanged ? previous : next
      })
      updateActive()
    }

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateActive)
    }

    collect()
    const observer = new MutationObserver(collect)
    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "hidden", "class"],
    })
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      observer.disconnect()
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [containerId, pathname])

  if (headings.length < 2) {
    return null
  }

  return (
    <aside className="hidden w-56 shrink-0 xl:block">
      <nav aria-labelledby="on-this-page-heading" className="sticky top-24 max-h-[calc(100svh-8rem)] overflow-y-auto">
        <p id="on-this-page-heading" className="text-foreground mb-3 text-sm font-semibold">
          On this page
        </p>
        <ul className="border-border space-y-1 border-l text-sm">
          {headings.map((heading, index) => {
            const isActive = heading.id === activeId
            return (
              <li key={`${heading.id}-${index}`}>
                <a
                  href={`#${heading.id}`}
                  aria-current={isActive ? "location" : undefined}
                  className={cn(
                    "-ml-px block border-l py-1 pr-2 leading-snug transition-colors",
                    heading.level === 3 ? "pl-6" : "pl-3",
                    isActive
                      ? "border-primary text-primary font-medium"
                      : "text-muted-foreground hover:text-foreground hover:border-foreground/40 border-transparent",
                  )}
                >
                  {heading.text}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}
