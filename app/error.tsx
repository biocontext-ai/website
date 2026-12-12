"use client"

import StatusCard from "@/components/status-card"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Home, RotateCcw } from "lucide-react"
import Link from "next/link"
import { useEffect } from "react"

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined

  return (
    <StatusCard
      icon={AlertTriangle}
      tone="destructive"
      title="This page could not be loaded"
      description={
        <>
          Try again in a moment.
          {digest && <span className="mt-2 block font-mono text-xs">Error reference: {digest}</span>}
        </>
      }
      actions={
        <>
          <Button onClick={() => retry()}>
            <RotateCcw />
            Try again
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              <Home />
              Go to the homepage
            </Link>
          </Button>
        </>
      }
    />
  )
}
