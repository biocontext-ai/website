"use client"

import { cn } from "@/lib/utils"
import { ImageIcon } from "lucide-react"
import { memo } from "react"
import { type Components, Streamdown } from "streamdown"
import "streamdown/styles.css"

const components: Components = {
  a: ({ node: _node, href, children, ...props }) => (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" {...props}>
      {children}
    </a>
  ),
  img: ({ node: _node, src, alt }) =>
    typeof src === "string" ? (
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="inline-flex items-center gap-1 align-middle"
      >
        <ImageIcon className="size-3.5" aria-hidden="true" />
        {alt || "Image"}
      </a>
    ) : null,
}

interface ChatMarkdownProps {
  children: string
  isStreaming?: boolean
  className?: string
}

function ChatMarkdownComponent({ children, isStreaming = false, className }: ChatMarkdownProps) {
  return (
    <Streamdown
      className={cn(
        "prose prose-sm max-w-none min-w-0 text-sm leading-6 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        className,
      )}
      mode={isStreaming ? "streaming" : "static"}
      isAnimating={isStreaming}
      components={components}
      linkSafety={{ enabled: false }}
      controls={{ code: { copy: true, download: false }, table: { copy: true, download: false, fullscreen: false } }}
    >
      {children}
    </Streamdown>
  )
}

export const ChatMarkdown = memo(ChatMarkdownComponent)
