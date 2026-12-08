import { auth } from "@/auth"
import DeleteBlogPostButton from "@/components/blog/delete-blog-post-button"
import { AuthorAvatar, getPostDate, getReadingTime, PostDate } from "@/components/blog/post-meta"
import Markdown from "@/components/markdown"
import PageBreadcrumbs from "@/components/page-breadcrumbs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { isUserAdmin } from "@/lib/auth"
import { getBlogPostBySlug, getRelatedBlogPosts } from "@/lib/blog"
import { Edit } from "lucide-react"
import { Metadata } from "next"
import { cacheLife, cacheTag } from "next/cache"
import Link from "next/link"
import { notFound } from "next/navigation"

interface BlogPostPageProps {
  params: Promise<{
    slug: string
  }>
}

async function getCachedBlogPost(slug: string, isAdmin: boolean) {
  "use cache"
  cacheLife("hours")
  cacheTag("blog:post")

  return getBlogPostBySlug(slug, isAdmin)
}

async function getCachedRelatedPosts(postId: string, keywords: string[], limit: number) {
  "use cache"
  cacheLife("hours")
  cacheTag("blog:post")

  return getRelatedBlogPosts(postId, keywords, limit)
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params
  const session = await auth()
  const isAdmin = session?.user?.id ? await isUserAdmin(session.user.id) : false
  const post = await getCachedBlogPost(slug, isAdmin)

  if (!post || (!post.published && !isAdmin)) {
    notFound()
  }

  return {
    title: post.metaTitle || post.title,
    description: post.metaDescription || post.excerpt || undefined,
    keywords: post.keywords,
    openGraph: {
      title: post.metaTitle || post.title,
      description: post.metaDescription || post.excerpt || undefined,
      type: "article",
      publishedTime: post.publishedAt ? post.publishedAt.toISOString() : undefined,
      authors: post.author.name ? [post.author.name] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: post.metaTitle || post.title,
      description: post.metaDescription || post.excerpt || undefined,
    },
  }
}

function normalizeForComparison(text: string): string {
  return text
    .replace(/[*_`#>[\]()!]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

function excerptRepeatsOpening(excerpt: string, content: string): boolean {
  const normalizedExcerpt = normalizeForComparison(excerpt).slice(0, 120)
  return normalizedExcerpt.length > 0 && normalizeForComparison(content).startsWith(normalizedExcerpt)
}

async function RelatedPosts({ currentPostId, keywords }: { currentPostId: string; keywords: string[] }) {
  const relatedPosts = await getCachedRelatedPosts(currentPostId, keywords, 3)

  if (relatedPosts.length === 0) {
    return null
  }

  return (
    <section aria-labelledby="related-posts-heading" className="mx-auto mt-16 max-w-5xl border-t pt-10">
      <h2 id="related-posts-heading" className="text-xl font-semibold tracking-tight">
        More from the blog
      </h2>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {relatedPosts.map((post) => (
          <article
            key={post.id}
            className="group bg-card hover:border-primary/40 hover:bg-accent/40 relative flex flex-col rounded-xl border p-5 transition-colors"
          >
            <p className="text-muted-foreground text-xs">
              <PostDate post={post} />
            </p>
            <h3 className="group-hover:text-primary mt-2 leading-snug font-semibold transition-colors">
              <Link
                href={`/blog/${post.slug}`}
                className="focus-visible:after:ring-ring after:absolute after:inset-0 after:rounded-xl focus-visible:outline-hidden focus-visible:after:ring-2"
              >
                {post.title}
              </Link>
            </h3>
            {post.excerpt && (
              <p className="text-muted-foreground mt-2 line-clamp-3 text-sm leading-relaxed">{post.excerpt}</p>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params
  const session = await auth()
  const isAdmin = session?.user?.id ? await isUserAdmin(session.user.id) : false

  const post = await getCachedBlogPost(slug, isAdmin)

  if (!post || (!post.published && !isAdmin)) {
    notFound()
  }

  const readingTime = getReadingTime(post.content)
  const showExcerpt = Boolean(post.excerpt) && !excerptRepeatsOpening(post.excerpt ?? "", post.content)

  return (
    <div className="container mx-auto px-4 py-8 sm:py-12">
      <div className="mx-auto mb-8 flex max-w-3xl flex-wrap items-center justify-between gap-3">
        <PageBreadcrumbs
          items={[{ label: "Blog", href: "/blog" }, { label: post.title }]}
          structuredData={post.published}
          className="mb-0 min-w-0"
        />
        {isAdmin && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/blog/edit/${post.id}`}>
                <Edit className="h-4 w-4" />
                Edit
              </Link>
            </Button>
            <DeleteBlogPostButton postId={post.id} postTitle={post.title} variant="outline" size="sm" />
          </div>
        )}
      </div>

      <article className="mx-auto max-w-3xl" itemScope itemType="https://schema.org/BlogPosting">
        <meta itemProp="datePublished" content={getPostDate(post).toISOString()} />
        <header className="mb-10 border-b pb-8">
          {!post.published && (
            <Badge variant="warning" className="mb-4">
              Draft
            </Badge>
          )}
          <h1
            className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl sm:leading-tight"
            itemProp="headline"
          >
            {post.title}
          </h1>
          {showExcerpt && (
            <p className="text-muted-foreground mt-4 text-lg leading-relaxed sm:text-xl" itemProp="description">
              {post.excerpt}
            </p>
          )}
          <div className="mt-6 flex items-center gap-3">
            <AuthorAvatar name={post.author.name} image={post.author.image} />
            <div className="min-w-0 text-sm">
              {post.author.name && (
                <p className="text-foreground font-medium" itemProp="author">
                  {post.author.name}
                </p>
              )}
              <p className="text-muted-foreground">
                <PostDate post={post} pattern="MMMM d, yyyy" />
                <span aria-hidden="true"> · </span>
                {readingTime} min read
              </p>
            </div>
          </div>
        </header>

        <div
          className="prose sm:prose-lg prose-headings:scroll-mt-24 prose-img:rounded-lg max-w-none [&_a]:wrap-anywhere"
          itemProp="articleBody"
        >
          <Markdown headingOffset={1}>{post.content}</Markdown>
        </div>

        {post.keywords.length > 0 && (
          <footer className="mt-12 border-t pt-6">
            <h2 className="sr-only">Tags</h2>
            <ul className="flex flex-wrap gap-2">
              {post.keywords.map((keyword) => (
                <li key={keyword}>
                  <Badge variant="secondary" className="font-medium" itemProp="keywords">
                    {keyword}
                  </Badge>
                </li>
              ))}
            </ul>
          </footer>
        )}
      </article>

      <RelatedPosts currentPostId={post.id} keywords={post.keywords} />
    </div>
  )
}
