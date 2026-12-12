import { revalidateTag } from "next/cache"
import "server-only"

export const CACHE_TAGS = {
  registryList: "registry:list",
  registryServer: "registry:server",
  registryMetrics: "registry:metrics",
  blogList: "blog:list",
  blogPost: "blog:post",
} as const

interface RevalidateOptions {
  immediate?: boolean
}

function profileFor({ immediate = false }: RevalidateOptions): string | { expire: number } {
  return immediate ? { expire: 0 } : "max"
}

export function revalidateRegistry(options: RevalidateOptions & { metrics?: boolean } = {}): void {
  const profile = profileFor(options)
  revalidateTag(CACHE_TAGS.registryList, profile)
  revalidateTag(CACHE_TAGS.registryServer, profile)
  if (options.metrics) revalidateTag(CACHE_TAGS.registryMetrics, profile)
}

export function revalidateBlog(options: RevalidateOptions = {}): void {
  const profile = profileFor(options)
  revalidateTag(CACHE_TAGS.blogList, profile)
  revalidateTag(CACHE_TAGS.blogPost, profile)
}
