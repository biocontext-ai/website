import { createAuthHandler, getOptionalAuth } from "@/lib/auth"
import {
  BLOG_POST_MAX_BODY_BYTES,
  deleteBlogPost,
  getBlogPostById,
  updateBlogPost,
  type UpdateBlogPostData,
} from "@/lib/blog"
import { revalidateBlog } from "@/lib/cache-tags"
import { createErrorResponse, createSuccessResponse } from "@/lib/error-handling"
import { logger } from "@/lib/monitoring"
import { readJson } from "@/lib/request-body"
import { connection, NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const updateBlogPostSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title must be 200 characters or less").optional(),
  excerpt: z.string().max(500, "Excerpt must be 500 characters or less").optional(),
  content: z.string().min(1, "Content is required").optional(),
  published: z.boolean().optional(),
  metaTitle: z.string().max(200, "Meta title must be 200 characters or less").optional(),
  metaDescription: z.string().max(500, "Meta description must be 500 characters or less").optional(),
  keywords: z.array(z.string()).optional(),
})

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connection()
  logger.apiRequest("GET", "/api/blog/[id]")

  try {
    const user = await getOptionalAuth(request)
    const isAdmin = !!user?.isAdmin

    const urlParams = await params
    const blogPost = await getBlogPostById(urlParams.id, isAdmin)

    if (!blogPost) {
      return NextResponse.json({ error: "Blog post not found" }, { status: 404 })
    }

    logger.info("Retrieved blog post", { blogPostId: urlParams.id, isAdmin })
    return createSuccessResponse({ blogPost })
  } catch (error) {
    logger.error("Failed to fetch blog post", error instanceof Error ? error : new Error(String(error)))
    return createErrorResponse(error, "Failed to fetch blog post")
  }
}

export const PUT = createAuthHandler(
  async (request: NextRequest, user, { params }: { params: Promise<{ id: string }> }) => {
    logger.apiRequest("PUT", "/api/blog/[id]")

    try {
      const urlParams = await params
      const existingPost = await getBlogPostById(urlParams.id, true)
      if (!existingPost) {
        return NextResponse.json({ error: "Blog post not found" }, { status: 404 })
      }

      const validatedData: UpdateBlogPostData = updateBlogPostSchema.parse(
        await readJson(request, BLOG_POST_MAX_BODY_BYTES),
      )

      const updatedPost = await updateBlogPost(urlParams.id, validatedData)

      logger.info("Updated blog post", { userId: user.id, blogPostId: urlParams.id })

      revalidateBlog({ immediate: true })

      return createSuccessResponse({
        message: "Blog post updated successfully",
        blogPost: updatedPost,
      })
    } catch (error) {
      logger.error("Failed to update blog post", error instanceof Error ? error : new Error(String(error)), {
        userId: user.id,
      })
      return createErrorResponse(error, "Failed to update blog post")
    }
  },
  true,
)

export const DELETE = createAuthHandler(
  async (request: NextRequest, user, { params }: { params: Promise<{ id: string }> }) => {
    logger.apiRequest("DELETE", "/api/blog/[id]")

    try {
      const urlParams = await params
      const existingPost = await getBlogPostById(urlParams.id, true)
      if (!existingPost) {
        return NextResponse.json({ error: "Blog post not found" }, { status: 404 })
      }

      await deleteBlogPost(urlParams.id)

      logger.info("Deleted blog post", { userId: user.id, blogPostId: urlParams.id })

      revalidateBlog({ immediate: true })

      return createSuccessResponse({
        message: "Blog post deleted successfully",
      })
    } catch (error) {
      logger.error("Failed to delete blog post", error instanceof Error ? error : new Error(String(error)), {
        userId: user.id,
      })
      return createErrorResponse(error, "Failed to delete blog post")
    }
  },
  true,
)
