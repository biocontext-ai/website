import { createAuthHandler } from "@/lib/auth"
import { revalidateRegistry } from "@/lib/cache-tags"
import { createErrorResponse } from "@/lib/error-handling"
import { deleteMCPServer } from "@/lib/registry"
import { NextRequest, NextResponse } from "next/server"

export const DELETE = createAuthHandler(
  async (request: NextRequest, user, context: { params: Promise<{ id: string }> }) => {
    try {
      const serverId = (await context.params).id

      if (!serverId) {
        return NextResponse.json({ error: "Server ID is required" }, { status: 400 })
      }

      await deleteMCPServer(serverId)

      revalidateRegistry({ immediate: true, metrics: true })

      return NextResponse.json({ message: "MCP server deleted successfully" })
    } catch (error) {
      return createErrorResponse(error, "Failed to delete MCP server")
    }
  },
  true,
)
