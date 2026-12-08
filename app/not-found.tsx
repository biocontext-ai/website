import StatusCard from "@/components/status-card"
import { Button } from "@/components/ui/button"
import { Database, Home, Search } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Page not found",
  description: "This page does not exist or has been moved.",
}

export default function NotFound() {
  return (
    <StatusCard
      icon={Search}
      title="Page not found"
      description="This page does not exist or has been moved."
      actions={
        <>
          <Button asChild variant="outline">
            <Link href="/">
              <Home />
              Go to the homepage
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/registry">
              <Database />
              Browse the registry
            </Link>
          </Button>
        </>
      }
    />
  )
}
