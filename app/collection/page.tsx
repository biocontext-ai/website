import { auth } from "@/auth"
import CollectionsGrid from "@/components/collections/collections-grid"
import CreateCollectionDialog from "@/components/collections/create-collection-dialog"
import EmptyState from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getPublicCollections, getUserCollections } from "@/lib/collections"
import { BookmarkIcon, Globe, PlusCircle, User } from "lucide-react"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Collections",
  description: "Lists of biomedical MCP servers that BioContextAI users have grouped and shared",
  keywords: ["MCP", "collections", "biomedical", "healthcare", "AI", "research"],
  openGraph: {
    title: "Collections | BioContextAI",
    description: "Lists of biomedical MCP servers that BioContextAI users have grouped and shared",
    type: "website",
  },
}

export default async function CollectionsPage() {
  const session = await auth()
  const isAuthenticated = !!session?.user

  const [userCollections, publicCollections] = await Promise.all([
    isAuthenticated ? getUserCollections(session.user.id) : Promise.resolve([]),
    getPublicCollections(),
  ])

  const visiblePublicCollections = publicCollections.filter((collection) => collection._count.items > 0)

  const createButton = (
    <CreateCollectionDialog>
      <Button className="gap-2">
        <PlusCircle className="h-4 w-4" />
        New collection
      </Button>
    </CreateCollectionDialog>
  )

  const publicEmptyState = (
    <EmptyState
      headingLevel="h3"
      icon={Globe}
      title="No public collections yet"
      description={
        isAuthenticated
          ? "Once you make a collection public and add a server to it, it shows up here."
          : "Sign in to create a collection and share it with others."
      }
    />
  )

  return (
    <div className="container mx-auto px-4 py-8 sm:py-12" itemScope itemType="https://schema.org/WebPage">
      <meta itemProp="name" content="BioContextAI Collections" />
      <meta
        itemProp="description"
        content="Lists of biomedical MCP servers that BioContextAI users have grouped and shared"
      />

      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl" itemProp="headline">
          Collections
        </h1>
        {isAuthenticated && <div className="shrink-0">{createButton}</div>}
      </header>

      {isAuthenticated ? (
        <Tabs defaultValue="my-collections" className="w-full gap-6">
          <TabsList className="w-full sm:w-fit">
            <TabsTrigger value="my-collections" className="gap-2 sm:px-4">
              <User className="h-4 w-4" aria-hidden="true" />
              Mine
              <span className="bg-foreground/5 rounded-full px-1.5 text-xs font-semibold tabular-nums">
                {userCollections.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="public-collections" className="gap-2 sm:px-4">
              <Globe className="h-4 w-4" aria-hidden="true" />
              Public
              <span className="bg-foreground/5 rounded-full px-1.5 text-xs font-semibold tabular-nums">
                {visiblePublicCollections.length}
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="my-collections" className="mt-0">
            <h2 className="sr-only">My collections</h2>
            {userCollections.length > 0 ? (
              <CollectionsGrid collections={userCollections} showOwner={false} showEditButton={true} />
            ) : (
              <EmptyState
                headingLevel="h3"
                icon={BookmarkIcon}
                title="No collections yet"
                description="Group the MCP servers you use into collections. You can keep them private or share them."
                action={createButton}
              />
            )}
          </TabsContent>

          <TabsContent value="public-collections" className="mt-0">
            <h2 className="sr-only">Public collections</h2>
            {visiblePublicCollections.length > 0 ? (
              <CollectionsGrid collections={visiblePublicCollections} showOwner={true} />
            ) : (
              publicEmptyState
            )}
          </TabsContent>
        </Tabs>
      ) : (
        <section aria-labelledby="public-collections-heading" className="space-y-4">
          <h2 id="public-collections-heading" className="text-muted-foreground text-sm font-medium">
            {visiblePublicCollections.length} public{" "}
            {visiblePublicCollections.length === 1 ? "collection" : "collections"}
          </h2>
          {visiblePublicCollections.length > 0 ? (
            <CollectionsGrid collections={visiblePublicCollections} showOwner={true} />
          ) : (
            publicEmptyState
          )}
        </section>
      )}
    </div>
  )
}
