import { blockUser, createAuthHandler, unblockUser } from "@/lib/auth"
import { createErrorResponse } from "@/lib/error-handling"
import { readJson } from "@/lib/request-body"
import { isBlockUserRequest } from "@/types/api"
import { NextRequest, NextResponse } from "next/server"

export const PATCH = createAuthHandler(
  async (request: NextRequest, user, context: { params: Promise<{ id: string }> }) => {
    try {
      const requestBody = await readJson(request)

      if (!isBlockUserRequest(requestBody)) {
        return NextResponse.json({ error: "Invalid request format" }, { status: 400 })
      }

      const { action } = requestBody
      const userId = (await context.params).id

      if (!userId) {
        return NextResponse.json({ error: "User ID is required" }, { status: 400 })
      }

      if (userId === user.id) {
        return NextResponse.json({ error: "You cannot block yourself" }, { status: 400 })
      }

      if (action === "block") {
        await blockUser(userId)
        return NextResponse.json({ message: "User blocked successfully" })
      } else if (action === "unblock") {
        await unblockUser(userId)
        return NextResponse.json({ message: "User unblocked successfully" })
      } else {
        return NextResponse.json({ error: "Invalid action. Use 'block' or 'unblock'" }, { status: 400 })
      }
    } catch (error) {
      return createErrorResponse(error, "Failed to update user status")
    }
  },
  true,
)
