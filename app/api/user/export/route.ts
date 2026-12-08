import { createAuthHandler } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { connection, NextRequest, NextResponse } from "next/server"

export const GET = createAuthHandler(async (request: NextRequest, user) => {
  await connection()
  try {
    if (!user.id) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    const userData = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        accounts: {
          select: {
            providerId: true,
            accountId: true,
            scope: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        sessions: {
          select: {
            id: true,
            expiresAt: true,
            ipAddress: true,
            userAgent: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        reviews: {
          include: {
            mcpServer: {
              select: {
                id: true,
                name: true,
                identifier: true,
              },
            },
          },
        },
        collections: {
          include: {
            items: {
              include: {
                mcpServer: {
                  select: {
                    id: true,
                    name: true,
                    identifier: true,
                  },
                },
              },
            },
          },
        },
        blogPosts: {
          select: {
            id: true,
            title: true,
            slug: true,
            excerpt: true,
            content: true,
            published: true,
            publishedAt: true,
            metaTitle: true,
            metaDescription: true,
            keywords: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        chatMessages: {
          select: {
            id: true,
            modelName: true,
            inputTokens: true,
            totalTokens: true,
            reasoningTokens: true,
            cachedInputTokens: true,
            createdAt: true,
            toolsCalls: {
              select: {
                toolName: true,
                mcpServerId: true,
                createdAt: true,
              },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    })

    if (!userData) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const rateLimits = await prisma.rateLimit.findMany({
      where: { userId: user.id },
      select: {
        resourceType: true,
        requestCount: true,
        windowStartTime: true,
        lastRequestTime: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    const exportData = {
      exportDate: new Date().toISOString(),
      exportVersion: "1.0",
      user: {
        id: userData.id,
        name: userData.name,
        email: userData.email,
        emailVerified: userData.emailVerified,
        image: userData.image,
        role: userData.role,
        status: userData.status,
        createdAt: userData.createdAt,
        updatedAt: userData.updatedAt,
      },
      accounts: userData.accounts,
      sessions: userData.sessions,
      reviews: userData.reviews,
      collections: userData.collections,
      blogPosts: userData.blogPosts,
      rateLimits: rateLimits,
      chatMessages: userData.chatMessages,
    }

    const response = NextResponse.json(exportData, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="user-data-export-${user.id}-${new Date().toISOString().split("T")[0]}.json"`,
      },
    })

    return response
  } catch (error) {
    console.error("Error exporting user data:", error)
    return NextResponse.json({ error: "Failed to export user data" }, { status: 500 })
  }
})
