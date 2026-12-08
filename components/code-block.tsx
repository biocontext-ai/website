"use client"

import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { cn } from "@/lib/utils"
import type { Root as HastRoot, RootContent } from "hast"
import "highlight.js/styles/github-dark.css"
import { createLowlight } from "lowlight"
import { Check, Copy } from "lucide-react"
import React from "react"

import bash from "highlight.js/lib/languages/bash"
import json from "highlight.js/lib/languages/json"
import python from "highlight.js/lib/languages/python"
import typescript from "highlight.js/lib/languages/typescript"

interface CodeBlockProps {
  value: string
  language?: string
  className?: string
  showCopyButton?: boolean
  editable?: boolean
}

const lowlight = createLowlight()

lowlight.register("javascript", typescript)
lowlight.register("js", typescript)
lowlight.register("typescript", typescript)
lowlight.register("ts", typescript)
lowlight.register("python", python)
lowlight.register("py", python)
lowlight.register("bash", bash)
lowlight.register("sh", bash)
lowlight.register("shell", bash)
lowlight.register("json", json)
lowlight.register("jsonc", json)

function renderHighlightNodes(nodes: RootContent[]): React.ReactNode[] {
  return nodes.map((node, index) => {
    if (node.type === "text") return node.value
    if (node.type !== "element") return null
    const classNames = node.properties.className
    return (
      <span key={index} className={Array.isArray(classNames) ? classNames.join(" ") : undefined}>
        {renderHighlightNodes(node.children)}
      </span>
    )
  })
}

function highlight(value: string, language: string): React.ReactNode {
  if (!lowlight.registered(language)) return value
  try {
    const tree: HastRoot = lowlight.highlight(language, value)
    return renderHighlightNodes(tree.children)
  } catch (error) {
    console.error("Failed to highlight code:", error)
    return value
  }
}

const CodeBlock: React.FC<CodeBlockProps> = ({
  value,
  language = "text",
  className,
  showCopyButton = true,
  editable = false,
}) => {
  const { copied: isCopied, copy } = useCopyToClipboard()
  const [editableValue, setEditableValue] = React.useState(value)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const highlightedCode = React.useMemo(() => highlight(value, language), [value, language])

  React.useEffect(() => {
    if (editable && textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = textareaRef.current.scrollHeight + "px"
    }
  }, [editableValue, editable])

  return (
    <div className={cn("not-prose group code-block relative", className)}>
      {showCopyButton && (
        <button
          type="button"
          onClick={() => void copy(editable ? editableValue : value)}
          className="bg-muted hover:bg-muted/80 focus-visible:ring-ring absolute top-2 right-2 z-10 rounded-md p-2 transition-[opacity,background-color] group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-hidden md:opacity-0"
          aria-label={isCopied ? "Copied" : "Copy code"}
        >
          {isCopied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
        </button>
      )}
      {editable ? (
        <textarea
          ref={textareaRef}
          value={editableValue}
          onChange={(e) => setEditableValue(e.target.value)}
          className="hljs focus:ring-primary/50 w-full resize-none overflow-x-auto rounded-lg border-none bg-transparent p-4 font-mono text-sm leading-relaxed whitespace-pre outline-hidden focus:ring-2"
          spellCheck={false}
        />
      ) : (
        <pre
          tabIndex={0}
          className="hljs dark:border-border overflow-x-auto rounded-lg border border-transparent p-4 font-mono text-sm leading-relaxed whitespace-pre"
        >
          <code>{highlightedCode}</code>
        </pre>
      )}
    </div>
  )
}

export default CodeBlock
