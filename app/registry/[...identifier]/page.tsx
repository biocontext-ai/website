import { auth } from "@/auth"
import SaveToCollectionDialog from "@/components/collections/save-to-collection-dialog"
import ServerCollections from "@/components/collections/server-collections"
import GitHub from "@/components/icons/github"
import PageBreadcrumbs from "@/components/page-breadcrumbs"
import { AggregateRatingDisplay } from "@/components/registry/aggregate-rating-display"
import DeleteMcpServerButton from "@/components/registry/delete-mcp-server-button"
import { GitHubReadmeDisplay } from "@/components/registry/github-readme-display"
import ImportToChatButton from "@/components/registry/import-to-chat-button"
import { InstallationDisplay } from "@/components/registry/installation-display"
import { getLicenseDisplayText } from "@/components/registry/license"
import { McpToolsDisplay } from "@/components/registry/mcp-tools-display"
import ReportButton from "@/components/registry/report-button"
import ReviewForm from "@/components/registry/review-form"
import ReviewsList from "@/components/registry/reviews-list"
import { ServerTabs } from "@/components/registry/server-tabs"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { TabsContent } from "@/components/ui/tabs"
import { isUserAdmin } from "@/lib/auth"
import { getMCPServerWithReviews, hasUserReviewed } from "@/lib/registry"
import { getUpstreamSummary } from "@/lib/registry-upstream"
import {
  BookOpen,
  BookmarkIcon,
  Check,
  FileCog,
  FileText,
  Star,
  TriangleAlert,
  User,
  Users,
  Wifi,
  Wrench,
} from "lucide-react"
import type { Metadata } from "next"
import { cacheLife, cacheTag } from "next/cache"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { type ReactNode } from "react"

interface ServerDetailPageProps {
  params: Promise<{
    identifier: string[]
  }>
}

const formatDate = (dateString?: string) => {
  if (!dateString) return "Unknown"
  try {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  } catch {
    return dateString
  }
}

type Props = {
  params: Promise<{ identifier: string[] }>
}

async function getCachedServerData(identifier: string) {
  "use cache"
  cacheLife("hours")
  cacheTag("registry:server")

  return getMCPServerWithReviews(identifier)
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const urlParams = await params
  const identifier = urlParams.identifier.join("/")
  const result = await getCachedServerData(identifier)

  if (!result) {
    return {
      title: "Server not found",
      description: "The requested MCP server could not be found in the registry.",
      robots: { index: false },
    }
  }

  const { server } = result

  return {
    title: `${server.name} | Registry`,
    description: server.description,
    keywords: server.keywords,
    openGraph: {
      title: server.name,
      description: server.description,
      type: "website",
    },
  }
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-muted-foreground shrink-0 text-sm">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium">{children}</dd>
    </div>
  )
}

function getGitHubUsername(url?: string): string | undefined {
  if (!url?.startsWith("https://github.com/")) return undefined
  return url.split("github.com/")[1]?.split("/")[0] || undefined
}

export default async function ServerDetailPage({ params }: ServerDetailPageProps) {
  const urlParams = await params
  const identifier = urlParams.identifier.join("/")
  const result = await getCachedServerData(identifier)

  if (!result) {
    notFound()
  }

  const session = await auth()

  const { server, serverId, reviews, aggregateRating, githubStars, githubReadme, mcpTools } = result
  const licenseText = getLicenseDisplayText(server.license)
  const hasLicense = licenseText !== "Unknown"
  const installationConfig = server.installationConfig
  const serverKey = server.identifier || server["@id"] || ""
  const toolCount = mcpTools?.length ?? 0
  const hasStars = githubStars !== undefined && githubStars > 0
  const hasFacts = hasStars || toolCount > 0 || !!server.url || !!installationConfig
  const userReview = session?.user?.id ? await hasUserReviewed(session.user.id, serverId) : null

  const isAdmin = session?.user?.id ? await isUserAdmin(session.user.id) : false
  const upstream = await getUpstreamSummary(server.identifier || identifier)
  const deprecatedUpstream = upstream?.status === "deprecated"

  return (
    <div
      className="container mx-auto px-4 py-6 sm:py-10"
      itemScope
      itemType="https://schema.org/SoftwareApplication"
      itemID={server["@id"] || ""}
    >
      {server.identifier && <meta itemProp="identifier" content={server.identifier} />}
      {server.applicationCategory && <meta itemProp="applicationCategory" content={server.applicationCategory} />}
      {server.datePublished && <meta itemProp="datePublished" content={server.datePublished} />}
      {server.additionalType?.map((type, index) => <link key={index} itemProp="additionalType" href={type} />) || (
        <link itemProp="additionalType" href="https://schema.org/SoftwareSourceCode" />
      )}
      {server.operatingSystem?.map((os, index) => (
        <meta key={index} itemProp="operatingSystem" content={os} />
      ))}
      {server.programmingLanguage?.map((lang, index) => (
        <meta key={index} itemProp="programmingLanguage" content={lang} />
      ))}
      {hasLicense && server.license && <meta itemProp="license" content={server.license} />}

      <PageBreadcrumbs items={[{ label: "Registry", href: "/registry" }, { label: server.name }]} />

      <header className="space-y-5 border-b pb-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl" itemProp="name">
              {server.name}
            </h1>
            {server.identifier && (
              <p className="text-muted-foreground font-mono text-sm break-all">{server.identifier}</p>
            )}
            {deprecatedUpstream && (
              <div className="flex flex-col items-start gap-1.5 pt-1">
                <Badge variant="outline" className="border-destructive/40 text-destructive-text" asChild>
                  <a href={upstream.url} target="_blank" rel="noopener noreferrer">
                    <TriangleAlert aria-hidden />
                    Deprecated upstream
                  </a>
                </Badge>
                <p className="text-muted-foreground max-w-2xl text-sm text-pretty">
                  {upstream.statusMessage ||
                    "The maintainers marked this server as deprecated in the official MCP Registry."}
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2 lg:shrink-0 lg:justify-end">
            <SaveToCollectionDialog mcpServerId={serverKey} serverName={server.name}>
              <Button variant="outline">
                <BookmarkIcon aria-hidden />
                Save
              </Button>
            </SaveToCollectionDialog>
            {server.softwareHelp?.url && (
              <Button asChild variant="outline">
                <a href={server.softwareHelp.url} target="_blank" rel="noopener noreferrer" itemProp="softwareHelp">
                  <BookOpen aria-hidden />
                  <span className="max-w-48 truncate">{server.softwareHelp.name || "Documentation"}</span>
                </a>
              </Button>
            )}
            {server.codeRepository && (
              <Button asChild>
                <a href={server.codeRepository} target="_blank" rel="noopener noreferrer" itemProp="codeRepository">
                  <GitHub className="size-4" aria-hidden />
                  Repository
                </a>
              </Button>
            )}
            {isAdmin && <DeleteMcpServerButton serverIdentifier={serverKey} serverName={server.name} />}
          </div>
        </div>

        <p
          className="text-muted-foreground max-w-5xl text-justify text-sm leading-relaxed hyphens-auto sm:text-base"
          itemProp="description"
        >
          {server.description}
        </p>

        {hasFacts && (
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            {hasStars && (
              <span className="inline-flex items-center gap-1.5">
                <Star className="size-4" aria-hidden />
                <span className="text-foreground font-medium">{githubStars.toLocaleString("en-US")}</span> GitHub stars
              </span>
            )}
            {toolCount > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Wrench className="size-4" aria-hidden />
                <span className="text-foreground font-medium">{toolCount}</span> {toolCount === 1 ? "tool" : "tools"}
              </span>
            )}
            {server.url && (
              <span className="text-foreground inline-flex items-center gap-1.5 font-medium">
                <Wifi className="text-primary size-4" aria-hidden />
                Remote server
              </span>
            )}
            {installationConfig && (
              <span className="text-foreground inline-flex items-center gap-1.5 font-medium">
                <FileCog className="text-primary size-4" aria-hidden />
                mcp.json
              </span>
            )}
          </div>
        )}

        {server.keywords && server.keywords.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
            {server.keywords.map((keyword) => (
              <li key={keyword}>
                <Badge variant="secondary" className="font-medium" itemProp="keywords">
                  {keyword}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </header>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-8">
          {server.featureList && server.featureList.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-xl" asChild>
                  <h2>Features</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {server.featureList.map((feature, index) => (
                    <li key={index} className="flex items-start gap-2.5 text-sm" itemProp="featureList">
                      <Check className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {installationConfig && <InstallationDisplay installationConfig={installationConfig} identifier={serverKey} />}

          <ServerTabs hasTools={toolCount > 0} toolsCount={toolCount} reviewsCount={reviews.length}>
            <TabsContent value="readme" className="mt-4">
              {server.codeRepository ? (
                <GitHubReadmeDisplay readmeData={githubReadme} repositoryUrl={server.codeRepository} />
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-xl" asChild>
                      <h2>
                        <FileText className="size-5" aria-hidden />
                        README
                      </h2>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground">No README available for this MCP server.</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {mcpTools && toolCount > 0 && (
              <TabsContent value="tools" className="mt-4">
                <McpToolsDisplay tools={mcpTools} serverName={server.name} />
              </TabsContent>
            )}

            <TabsContent value="reviews" className="mt-4">
              <Card>
                <CardHeader className="flex flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle className="text-xl" asChild>
                    <h2>Reviews</h2>
                  </CardTitle>
                  <AggregateRatingDisplay aggregateRating={aggregateRating} serverName={server.name} />
                </CardHeader>
                <CardContent className="space-y-6">
                  {session?.user ? (
                    <div className="rounded-lg border p-4 sm:p-6">
                      <ReviewForm
                        mcpServerId={serverId}
                        serverName={server.name}
                        existingReview={userReview ?? undefined}
                      />
                    </div>
                  ) : (
                    <div className="bg-muted/60 flex flex-col gap-3 rounded-lg p-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-muted-foreground text-sm">Sign in to write a review for this MCP server.</p>
                      <Button size="sm" asChild className="self-start sm:self-auto">
                        <Link href="/signin">Sign in</Link>
                      </Button>
                    </div>
                  )}

                  {reviews.length > 0 && (
                    <>
                      <Separator />
                      <ReviewsList reviews={reviews} currentUserId={session?.user?.id} />
                    </>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </ServerTabs>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:max-h-[calc(100svh-7rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg" asChild>
                <h2>Details</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {server.url && (
                <div className="bg-muted/50 space-y-3 rounded-lg border p-3">
                  <div className="space-y-1">
                    <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium">
                      <Wifi className="size-3.5" aria-hidden />
                      Remote MCP server
                    </p>
                    <a
                      href={server.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary block font-mono text-xs break-all hover:underline"
                      itemProp="url"
                    >
                      {server.url}
                    </a>
                  </div>
                  <ImportToChatButton serverName={server.name} serverUrl={server.url} />
                </div>
              )}

              <dl className="divide-y">
                {hasLicense && <DetailRow label="License">{licenseText}</DetailRow>}
                {server.programmingLanguage && server.programmingLanguage.length > 0 && (
                  <DetailRow label={server.programmingLanguage.length === 1 ? "Language" : "Languages"}>
                    {server.programmingLanguage.join(", ")}
                  </DetailRow>
                )}
                {server.operatingSystem && server.operatingSystem.length > 0 && (
                  <DetailRow label="Platforms">{server.operatingSystem.join(", ")}</DetailRow>
                )}
                {server.tokenCount !== undefined && server.tokenCount !== null && server.tokenCount > 0 && (
                  <DetailRow label="Context usage">
                    <span className="tabular-nums">~{server.tokenCount.toLocaleString("en-US")} tokens</span>
                  </DetailRow>
                )}
                {server.datePublished && <DetailRow label="Published">{formatDate(server.datePublished)}</DetailRow>}
                {reviews.length > 0 && (
                  <div className="space-y-1.5 py-2.5">
                    <dt className="text-muted-foreground text-sm">Reviews</dt>
                    <dd>
                      <AggregateRatingDisplay aggregateRating={aggregateRating} serverName={server.name} />
                    </dd>
                  </div>
                )}
              </dl>

              {server.maintainer && server.maintainer.length > 0 && (
                <div className="space-y-3">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                    <Users className="text-muted-foreground size-4" aria-hidden />
                    Maintainers
                  </h3>
                  <ul className="space-y-2.5">
                    {server.maintainer.map((maintainer, index) => {
                      const username = getGitHubUsername(maintainer.url)
                      return (
                        <li
                          key={index}
                          className="flex items-center gap-3"
                          itemProp="maintainer"
                          itemScope
                          itemType={`https://schema.org/${maintainer["@type"]}`}
                        >
                          <meta itemProp="name" content={maintainer.name} />
                          {maintainer.identifier && <meta itemProp="identifier" content={maintainer.identifier} />}
                          {maintainer.url && <meta itemProp="url" content={maintainer.url} />}
                          {username ? (
                            <Image
                              src={`https://github.com/${username}.png?size=64`}
                              alt=""
                              className="bg-muted size-8 shrink-0 rounded-full"
                              width={32}
                              height={32}
                              unoptimized
                              itemProp="image"
                            />
                          ) : (
                            <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-full">
                              {maintainer["@type"] === "Person" ? (
                                <User className="size-4" aria-hidden />
                              ) : (
                                <Users className="size-4" aria-hidden />
                              )}
                            </span>
                          )}
                          <div className="min-w-0 text-sm">
                            {maintainer.url ? (
                              <a
                                href={maintainer.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block truncate font-medium hover:underline"
                              >
                                {maintainer.name}
                              </a>
                            ) : (
                              <p className="truncate font-medium">{maintainer.name}</p>
                            )}
                            {maintainer.identifier && (
                              <p className="text-muted-foreground truncate text-xs">@{maintainer.identifier}</p>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}

              <div className="border-t pt-3">
                <ReportButton identifier={identifier} />
              </div>
            </CardContent>
          </Card>

          <ServerCollections serverId={serverKey} serverName={server.name} />
        </aside>
      </div>
    </div>
  )
}
