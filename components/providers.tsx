"use client"

import { Toaster } from "@/components/ui/sonner"
import { SessionContext, type Session } from "@/lib/auth-client"

interface ProvidersProps {
  children: React.ReactNode
  session: Promise<Session | null>
}

export default function Providers({ children, session }: ProvidersProps) {
  return (
    <SessionContext value={session}>
      {children}
      <Toaster />
    </SessionContext>
  )
}
