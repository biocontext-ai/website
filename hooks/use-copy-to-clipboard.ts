"use client"

import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

const COPIED_RESET_MS = 2000

export function useCopyToClipboard(): { copied: boolean; copy: (text: string) => Promise<boolean> } {
  const [copied, setCopied] = useState(false)
  const timeoutRef = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timeoutRef.current), [])

  const copy = async (text: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      toast.error("Could not copy to the clipboard")
      return false
    }
    setCopied(true)
    window.clearTimeout(timeoutRef.current)
    timeoutRef.current = window.setTimeout(() => setCopied(false), COPIED_RESET_MS)
    return true
  }

  return { copied, copy }
}
