import BlogPostsSkeleton from "@/components/blog/blog-posts-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <span role="status" className="sr-only">
        Loading…
      </span>
      <Skeleton className="mb-8 h-10 w-32" />
      <Skeleton className="mb-8 h-10 w-full" />
      <BlogPostsSkeleton />
    </div>
  )
}
