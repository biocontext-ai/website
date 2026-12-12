import StatusCard from "@/components/status-card"
import { Button } from "@/components/ui/button"
import { Search } from "lucide-react"
import Link from "next/link"

export default function NotFound() {
  return (
    <StatusCard
      icon={Search}
      title="Server not found"
      description="This MCP server does not exist or has been removed from the registry."
      actions={
        <Button asChild variant="outline">
          <Link href="/registry">Browse the registry</Link>
        </Button>
      }
    />
  )
}
