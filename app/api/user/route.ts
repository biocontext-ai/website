import { createAuthHandler, getAllUsers } from "@/lib/auth"
import { connection, NextRequest, NextResponse } from "next/server"
import { z } from "zod"

// Search query validation schema
const userSearchSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z
    .string()
    .max(200, "Search query too long")
    .trim()
    .transform((val) => val.replace(/[<>{}[\]]/g, ""))
    .optional(),
})

// GET /api/user - List all users with pagination (admin only)
export const GET = createAuthHandler(
  async (request: NextRequest) => {
    await connection()
    try {
      const { searchParams } = new URL(request.url)

      const parsed = userSearchSchema.safeParse({
        page: searchParams.get("page") ?? undefined,
        pageSize: searchParams.get("pageSize") ?? undefined,
        search: searchParams.get("search") ?? undefined,
      })
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid query parameters" }, { status: 400 })
      }

      const result = await getAllUsers(parsed.data.page, parsed.data.pageSize, parsed.data.search || undefined)
      return NextResponse.json(result)
    } catch (error) {
      console.error("Error fetching users:", error)
      return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 })
    }
  },
  true, // Require admin access
)
