import { auth } from "@/auth"
import EditCollectionDialog from "@/components/collections/edit-collection-dialog"
import EmptyState from "@/components/empty-state"
import PageBreadcrumbs from "@/components/page-breadcrumbs"
import RegistryCard from "@/components/registry/registry-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getCollectionBySlug } from "@/lib/collections"
import { calculateAggregateRating, transformPrismaToMCPServer } from "@/lib/registry"
import { format } from "date-fns"
import { BookmarkIcon, Calendar, Edit, Globe, Lock, User } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

interface CollectionPageProps {
  params: Promise<{ identifier: string }>
}

export async function generateMetadata({ params }: CollectionPageProps): Promise<Metadata> {
  const { identifier } = await params
  const session = await auth()
  const collection = await getCollectionBySlug(identifier, session?.user?.id)

  if (!collection || (!collection.isPublic && session?.user?.id !== collection.ownerId)) {
    notFound()
  }

  return {
    title: `${collection.name} | Collections`,
    description: collection.description || `${collection.name}: a collection of biomedical MCP servers on BioContextAI`,
    keywords: collection.keywords?.length ? collection.keywords : ["MCP", "collections", "biomedical"],
    openGraph: {
      title: `${collection.name} | BioContextAI`,
      description:
        collection.description || `${collection.name}: a collection of biomedical MCP servers on BioContextAI`,
      type: "website",
    },
  }
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const { identifier } = await params
  const session = await auth()
  const collection = await getCollectionBySlug(identifier, session?.user?.id)

  if (!collection) {
    notFound()
  }

  // Check if user can view this collection
  const canView = collection.isPublic || session?.user?.id === collection.ownerId
  if (!canView) {
    notFound()
  }

  const isOwner = session?.user?.id === collection.ownerId

  // Transform servers for display
  const servers = collection.items.map((item) => {
    // Create a mock server structure for transformPrismaToMCPServer
    const mockServer = {
      ...item.mcpServer,
      reviews: [], // Use empty reviews since we only have rating data
      additionalTypes: [],
      maintainers: [],
      operatingSystems: [],
      features: [],
    }

    const transformedServer = transformPrismaToMCPServer(mockServer)

    return {
      ...transformedServer,
      aggregateRating: calculateAggregateRating(item.mcpServer.reviews),
      githubStars: item.mcpServer.githubStars?.starCount,
      addedAt: item.addedAt,
      notes: item.notes,
    }
  })

  const serverCount = servers.length

  return (
    <div className="container mx-auto px-4 py-8 sm:py-12" itemScope itemType="https://schema.org/Collection">
      {collection.description && <meta itemProp="description" content={collection.description} />}

      <PageBreadcrumbs
        items={[{ label: "Collections", href: "/collection" }, { label: collection.name }]}
        structuredData={collection.isPublic}
      />

      <header className="mb-10 flex flex-col gap-6 border-b pb-8 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight wrap-anywhere sm:text-4xl" itemProp="name">
              {collection.name}
            </h1>
            <Badge variant={collection.isPublic ? "secondary" : "outline"} className="gap-1">
              {collection.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              {collection.isPublic ? "Public" : "Private"}
            </Badge>
            {collection.isDefault && <Badge variant="outline">Default</Badge>}
          </div>

          {collection.description && (
            <p className="text-muted-foreground max-w-3xl text-lg leading-relaxed">{collection.description}</p>
          )}

          <div className="text-muted-foreground flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span className="flex items-center gap-1.5">
              <User className="h-4 w-4" aria-hidden="true" />
              <span itemProp="author">{collection.owner.name || "Anonymous"}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <BookmarkIcon className="h-4 w-4" aria-hidden="true" />
              {serverCount} {serverCount === 1 ? "server" : "servers"}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>
                Updated{" "}
                <time dateTime={new Date(collection.updatedAt).toISOString()}>
                  {format(new Date(collection.updatedAt), "MMM d, yyyy")}
                </time>
              </span>
            </span>
          </div>

          {collection.keywords && collection.keywords.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Keywords">
              {collection.keywords.map((keyword) => (
                <li key={keyword}>
                  <Badge variant="secondary" className="font-medium" itemProp="keywords">
                    {keyword}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        {isOwner && (
          <div className="shrink-0">
            <EditCollectionDialog collection={collection}>
              <Button variant="outline" size="sm">
                <Edit className="h-4 w-4" />
                Edit collection
              </Button>
            </EditCollectionDialog>
          </div>
        )}
      </header>

      <section aria-labelledby="collection-servers-heading">
        <h2 id="collection-servers-heading" className="mb-6 text-xl font-semibold tracking-tight">
          Servers in this collection
        </h2>

        {serverCount > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {servers.map((server, index) => (
              <RegistryCard key={server["@id"] || server.identifier || index} item={server}>
                {server.notes && (
                  <p className="bg-muted/50 text-muted-foreground rounded-md p-3 text-sm leading-relaxed">
                    {server.notes}
                  </p>
                )}
                {server.addedAt && (
                  <p className="text-muted-foreground text-xs">
                    Added{" "}
                    <time dateTime={new Date(server.addedAt).toISOString()}>
                      {format(new Date(server.addedAt), "MMM d, yyyy")}
                    </time>
                  </p>
                )}
              </RegistryCard>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={BookmarkIcon}
            title="No servers yet"
            headingLevel="h3"
            description={
              isOwner
                ? "Use the bookmark button on any server in the registry to add it here."
                : "This collection doesn't contain any servers yet."
            }
            action={
              isOwner ? (
                <Button asChild variant="outline">
                  <Link href="/registry">Browse the registry</Link>
                </Button>
              ) : undefined
            }
          />
        )}
      </section>
    </div>
  )
}
