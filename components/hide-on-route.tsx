"use client"

import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

export default function HideOnRoute({ prefix, children }: { prefix: string; children: ReactNode }) {
  const pathname = usePathname()
  return pathname.startsWith(prefix) ? null : children
}
