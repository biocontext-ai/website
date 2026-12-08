import { auth } from "@/auth"
import BlogPostsSkeleton from "@/components/blog/blog-posts-skeleton"
import BlogSearchInput from "@/components/blog/blog-search-input"
import DeleteBlogPostButton from "@/components/blog/delete-blog-post-button"
import { AuthorAvatar, getReadingTime, PostDate } from "@/components/blog/post-meta"
import EmptyState from "@/components/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { isUserAdmin } from "@/lib/auth"
import { getBlogPosts } from "@/lib/blog"
import { Edit, Newspaper, PlusCircle } from "lucide-react"
import type { Metadata } from "next"
import { cacheLife, cacheTag } from "next/cache"
import Link from "next/link"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Read the latest news, updates, and insights about biomedical Model Context Protocol servers, AI-driven research tools, and the BioContextAI community.",
  keywords: [
    "BioContextAI blog",
    "MCP news",
    "biomedical AI updates",
    "research software",
    "computational biology",
    "bioinformatics",
    "AI in healthcare",
    "Model Context Protocol",
  ],
  openGraph: {
    title: "Blog | BioContextAI",
    description: "Latest news and insights about biomedical MCP servers and AI-driven research tools",
    type: "website",
  },
}

interface BlogPageSearchParams {
  page?: string
  search?: string
}

async function getCachedBlogPosts(
  filters: Parameters<typeof getBlogPosts>[0],
  pagination: Parameters<typeof getBlogPosts>[1],
) {
  "use cache"
  cacheLife("hours")
  cacheTag("blog:list")

  return getBlogPosts(filters, pagination)
}

async function BlogPostsList({ page, search, isAdmin }: { page: number; search?: string; isAdmin: boolean }) {
  const result = await getCachedBlogPosts(
    {
      published: !isAdmin ? true : undefined,
      search,
    },
    { page, limit: 10 },
  )

  const { posts, totalPages, currentPage, hasNextPage, hasPreviousPage } = result

  if (posts.length === 0) {
    return (
      <EmptyState
        icon={Newspaper}
        title={search ? "No posts match your search" : "No posts yet"}
        description={
          search ? (
            <>
              Try a different word, or{" "}
              <Link href="/blog" className="text-primary underline-offset-4 hover:underline">
                see all posts
              </Link>
              .
            </>
          ) : (
            "New posts will show up here."
          )
        }
      />
    )
  }

  return (
    <>
      <ol className="divide-y border-y">
        {posts.map((post) => (
          <li key={post.id}>
            <article className="group relative grid gap-2 py-8 sm:grid-cols-[8rem_1fr] sm:gap-8">
              <div className="text-muted-foreground flex items-center gap-2 text-sm sm:flex-col sm:items-start sm:pt-1.5">
                <PostDate post={post} />
                {!post.published && <Badge variant="warning">Draft</Badge>}
              </div>
              <div className="min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <h2 className="group-hover:text-primary text-xl leading-snug font-semibold tracking-tight text-balance transition-colors sm:text-2xl">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="focus-visible:after:ring-ring after:absolute after:inset-0 focus-visible:outline-hidden focus-visible:after:rounded-lg focus-visible:after:ring-2"
                    >
                      {post.title}
                    </Link>
                  </h2>
                  {isAdmin && (
                    <div className="relative z-10 flex shrink-0 items-center gap-1">
                      <Button variant="ghost" size="icon" asChild>
                        <Link href={`/blog/edit/${post.id}`} aria-label={`Edit ${post.title}`}>
                          <Edit className="h-4 w-4" />
                        </Link>
                      </Button>
                      <DeleteBlogPostButton postId={post.id} postTitle={post.title} variant="ghost" size="icon" />
                    </div>
                  )}
                </div>
                {post.excerpt && (
                  <p className="text-muted-foreground mt-2 line-clamp-3 leading-relaxed">{post.excerpt}</p>
                )}
                <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                  {post.author.name && (
                    <span className="text-foreground flex items-center gap-2 font-medium">
                      <AuthorAvatar name={post.author.name} image={post.author.image} className="size-6" />
                      {post.author.name}
                    </span>
                  )}
                  {post.author.name && <span aria-hidden="true">·</span>}
                  <span>{getReadingTime(post.content)} min read</span>
                  {post.keywords.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5 sm:ml-auto" aria-label="Tags">
                      {post.keywords.slice(0, 3).map((keyword) => (
                        <li key={keyword}>
                          <Badge variant="secondary" className="font-medium">
                            {keyword}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </article>
          </li>
        ))}
      </ol>

      {totalPages > 1 && (
        <div className="mt-8 flex justify-center">
          <Pagination>
            <PaginationContent>
              {hasPreviousPage && (
                <PaginationItem>
                  <PaginationPrevious
                    href={`/blog?page=${currentPage - 1}${search ? `&search=${encodeURIComponent(search)}` : ""}`}
                  />
                </PaginationItem>
              )}

              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const pageNum = Math.max(1, Math.min(totalPages - 4, currentPage - 2)) + i
                return (
                  <PaginationItem key={pageNum}>
                    <PaginationLink
                      href={`/blog?page=${pageNum}${search ? `&search=${encodeURIComponent(search)}` : ""}`}
                      isActive={pageNum === currentPage}
                    >
                      {pageNum}
                    </PaginationLink>
                  </PaginationItem>
                )
              })}

              {hasNextPage && (
                <PaginationItem>
                  <PaginationNext
                    href={`/blog?page=${currentPage + 1}${search ? `&search=${encodeURIComponent(search)}` : ""}`}
                  />
                </PaginationItem>
              )}
            </PaginationContent>
          </Pagination>
        </div>
      )}
    </>
  )
}

export default async function BlogPage(props: { searchParams: Promise<BlogPageSearchParams> }) {
  const searchParams = await props.searchParams
  const page = Math.max(1, Number(searchParams.page) || 1)
  const search = searchParams.search

  const session = await auth()
  const isAdmin = session?.user?.id ? await isUserAdmin(session.user.id) : false

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Blog</h1>
        {isAdmin && (
          <Button asChild>
            <Link href="/blog/create">
              <PlusCircle className="h-4 w-4" />
              New post
            </Link>
          </Button>
        )}
      </header>

      <div className="mb-8">
        <BlogSearchInput />
      </div>

      <Suspense fallback={<BlogPostsSkeleton />}>
        <BlogPostsList page={page} search={search} isAdmin={isAdmin} />
      </Suspense>
    </div>
  )
}
