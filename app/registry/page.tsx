import SearchableRegistryList from "@/components/registry/searchable-registry-list"
import { Button } from "@/components/ui/button"
import { getPaginatedMCPServers } from "@/lib/registry"
import { Plus } from "lucide-react"
import type { Metadata } from "next"
import { cacheLife, cacheTag } from "next/cache"
import Link from "next/link"

export const metadata: Metadata = {
  title: "MCP Server Registry",
  description:
    "Search MCP servers that connect AI assistants to biomedical databases and tools, with installation instructions for each.",
  keywords: ["MCP", "Model Context Protocol", "biomedical", "healthcare", "AI", "research"],
  openGraph: {
    title: "MCP Server Registry | BioContextAI",
    description: "Discover and integrate Model Context Protocol servers for biomedical applications",
    type: "website",
  },
}

interface RegistryPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

async function RegistryContent({
  page,
  search,
  sortBy,
  hasInstallation,
  isRemote,
}: {
  page: number
  search: string
  sortBy: "recommended" | "alphabetical" | "rating-desc" | "stars-desc" | "tools-desc" | "date-newest" | "date-oldest"
  hasInstallation: boolean
  isRemote: boolean
}) {
  "use cache"
  cacheLife("minutes")
  cacheTag("registry:list")

  const paginatedData = await getPaginatedMCPServers({
    page,
    limit: 18,
    search,
    sortBy,
    hasInstallation,
    isRemote,
  })

  return (
    <div itemScope itemType="https://schema.org/ItemList" itemProp="mainEntity">
      <meta itemProp="numberOfItems" content={paginatedData.totalCount.toString()} />
      <meta itemProp="name" content="BioContextAI MCP Server Registry" />
      <SearchableRegistryList
        servers={paginatedData.servers}
        totalCount={paginatedData.totalCount}
        totalPages={paginatedData.totalPages}
        currentPage={paginatedData.currentPage}
      />
    </div>
  )
}

export default async function RegistryPage({ searchParams }: RegistryPageProps) {
  const params = await searchParams
  const currentPage = Number(params.page) || 1
  const searchQuery = typeof params.search === "string" ? params.search : ""
  const sortBy = (typeof params.sort === "string" ? params.sort : "recommended") as
    "recommended" | "alphabetical" | "rating-desc" | "stars-desc" | "tools-desc" | "date-newest" | "date-oldest"
  const hasInstallation = params.hasInstallation === "true"
  const isRemote = params.isRemote === "true"

  return (
    <div className="container mx-auto px-4 py-8 sm:py-10" itemScope itemType="https://schema.org/WebPage">
      <meta itemProp="name" content="BioContextAI Registry" />
      <meta
        itemProp="description"
        content="Search MCP servers that connect AI assistants to biomedical databases and tools, with installation instructions for each."
      />
      <link itemProp="url" href="https://biocontext.ai/registry" />

      <div className="space-y-8">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl" itemProp="headline">
              Registry
            </h1>
            <p className="text-muted-foreground max-w-2xl text-base text-pretty sm:text-lg">
              MCP servers that give your AI assistant access to biomedical databases and tools. Each entry shows how to
              install it.
            </p>
          </div>
          <Button asChild className="self-start sm:self-auto">
            <Link href="/registry/editor">
              <Plus aria-hidden />
              Add your server
            </Link>
          </Button>
        </header>

        <RegistryContent
          page={currentPage}
          search={searchQuery}
          sortBy={sortBy}
          hasInstallation={hasInstallation}
          isRemote={isRemote}
        />
      </div>
    </div>
  )
}
