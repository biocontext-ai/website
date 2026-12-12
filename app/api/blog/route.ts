import { auth } from "@/auth"
import { createAuthHandler, isUserAdmin } from "@/lib/auth"
import {
  BLOG_POST_MAX_BODY_BYTES,
  createBlogPost,
  getBlogPosts,
  type BlogPostFilters,
  type CreateBlogPostData,
  type PaginationOptions,
} from "@/lib/blog"
import { revalidateBlog } from "@/lib/cache-tags"
import { createErrorResponse, createSuccessResponse } from "@/lib/error-handling"
import { getRequestContext, logger } from "@/lib/monitoring"
import { readJson } from "@/lib/request-body"
import { connection, NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const createBlogPostSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title must be 200 characters or less"),
  excerpt: z.string().max(500, "Excerpt must be 500 characters or less").optional(),
  content: z.string().min(1, "Content is required"),
  published: z.boolean().optional().default(false),
  metaTitle: z.string().max(200, "Meta title must be 200 characters or less").optional(),
  metaDescription: z.string().max(500, "Meta description must be 500 characters or less").optional(),
  keywords: z.array(z.string()).optional().default([]),
})

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  published: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  authorId: z.string().max(100).optional(),
  search: z.string().max(200).optional(),
})

export async function GET(request: NextRequest) {
  await connection()
  try {
    const query = listQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams))
    if (!query.success) {
      return NextResponse.json({ error: "Invalid query parameters" }, { status: 400 })
    }
    const { page, limit, published, authorId, search } = query.data

    const session = await auth()
    const isAdmin = session?.user?.id ? await isUserAdmin(session.user.id) : false

    const filters: BlogPostFilters = {
      published: isAdmin ? published : true,
      authorId,
      search,
    }

    const pagination: PaginationOptions = { page, limit }
    const result = await getBlogPosts(filters, pagination)

    return NextResponse.json(result)
  } catch (error) {
    console.error("Error fetching blog posts:", error)
    return NextResponse.json({ error: "Failed to fetch blog posts" }, { status: 500 })
  }
}

export const POST = createAuthHandler(async (request: NextRequest, user) => {
  const context = getRequestContext(request)
  logger.apiRequest("POST", "/api/blog", { ...context, userId: user.id })

  try {
    const validatedData = createBlogPostSchema.parse(await readJson(request, BLOG_POST_MAX_BODY_BYTES))

    const blogPostData: CreateBlogPostData = {
      ...validatedData,
      authorId: user.id,
    }

    const blogPost = await createBlogPost(blogPostData)

    logger.info("Blog post created", { blogPostId: blogPost.id, userId: user.id })

    revalidateBlog({ immediate: true })

    return createSuccessResponse(
      {
        message: "Blog post created successfully",
        blogPost,
      },
      201,
    )
  } catch (error) {
    logger.error("Failed to create blog post", error as Error, { userId: user.id })
    return createErrorResponse(error, "Failed to create blog post")
  }
}, true)
