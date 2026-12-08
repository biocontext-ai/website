import "server-only"

import { prisma } from "@/lib/prisma"
import { safeDecodeURIComponent } from "@/lib/utils"

type ContentVisibility = "public" | "restricted" | "missing"

const PUBLIC_PATH_CACHE_TTL_MS = 5 * 60 * 1000
const PUBLIC_PATH_CACHE_MAX_ENTRIES = 1000
const publicPathCache = new Map<string, number>()

async function lookupVisibility(segments: string[], userId?: string): Promise<ContentVisibility | null> {
  const [section, ...rest] = segments

  if (section === "registry" && rest.length > 0 && rest[0] !== "editor") {
    const identifier = rest.join("/")
    const server = await prisma.mcpServer.findUnique({ where: { identifier }, select: { id: true } })
    return server ? "public" : "missing"
  }

  if (section === "blog" && rest.length === 1 && rest[0] !== "create") {
    const post = await prisma.blogPost.findUnique({ where: { slug: rest[0] }, select: { published: true } })
    if (!post) return "missing"
    if (post.published) return "public"
    return userId ? "restricted" : "missing"
  }

  if (section === "collection" && rest.length === 1) {
    const collection = await prisma.collection.findUnique({
      where: { slug: rest[0] },
      select: { isPublic: true, ownerId: true },
    })
    if (!collection) return "missing"
    if (collection.isPublic) return "public"
    return userId && collection.ownerId === userId ? "restricted" : "missing"
  }

  return null
}

function rememberPublicPath(pathname: string): void {
  if (publicPathCache.size >= PUBLIC_PATH_CACHE_MAX_ENTRIES) {
    const oldestKey = publicPathCache.keys().next().value
    if (oldestKey !== undefined) publicPathCache.delete(oldestKey)
  }
  publicPathCache.set(pathname, Date.now() + PUBLIC_PATH_CACHE_TTL_MS)
}

export async function isMissingContentPath(pathname: string, userId?: string): Promise<boolean> {
  const cachedUntil = publicPathCache.get(pathname)
  if (cachedUntil !== undefined) {
    if (cachedUntil > Date.now()) return false
    publicPathCache.delete(pathname)
  }

  const segments = pathname.split("/").filter(Boolean)
  const decodedSegments = segments.map(safeDecodeURIComponent)
  if (decodedSegments.some((segment) => segment === null)) return false

  try {
    const visibility = await lookupVisibility(decodedSegments as string[], userId)
    if (visibility === "public") rememberPublicPath(pathname)
    return visibility === "missing"
  } catch (error) {
    console.error("Failed to check content visibility:", error)
    return false
  }
}
