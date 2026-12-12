import { blockUserOperations } from "@/lib/auth"
import { ApiException } from "@/lib/error-handling"
import { isUniqueConstraintError, prisma } from "@/lib/prisma"
import { toUpstreamSummary, upstreamSummarySelect, type UpstreamSummary } from "@/lib/registry-upstream"
import { safeDecodeURIComponent } from "@/lib/utils"
import { AdditionalType, OperatingSystem, Prisma, ProgrammingLanguage, UserRole } from "@prisma/client"

export const EXAMPLE_SERVER_IDENTIFIER = "example/example-mcp-server"

const ADDITIONAL_TYPE_URLS: Record<AdditionalType, string> = {
  ScholarlyArticle: "https://schema.org/ScholarlyArticle",
  SoftwareSourceCode: "https://schema.org/SoftwareSourceCode",
}

const OPERATING_SYSTEM_LABELS: Record<OperatingSystem, string> = {
  Windows: "Windows",
  macOS: "macOS",
  Linux: "Linux",
  Unix: "Unix",
  CrossPlatform: "Cross-platform",
}

const PROGRAMMING_LANGUAGE_LABELS: Record<ProgrammingLanguage, string> = {
  Python: "Python",
  TypeScript: "TypeScript",
  JavaScript: "JavaScript",
  R: "R",
  Julia: "Julia",
  Java: "Java",
  Go: "Go",
  Rust: "Rust",
  CSharp: "C#",
  CPlusPlus: "C++",
  Other: "Other",
}

function enumFromLabel<T extends string>(labels: Record<T, string>, label: string): T | undefined {
  return (Object.keys(labels) as T[]).find((value) => labels[value] === label)
}

export const additionalTypeFromUrl = (url: string): AdditionalType | undefined =>
  enumFromLabel(ADDITIONAL_TYPE_URLS, url)
export const operatingSystemFromLabel = (label: string): OperatingSystem | undefined =>
  enumFromLabel(OPERATING_SYSTEM_LABELS, label)
export const programmingLanguageFromLabel = (label: string): ProgrammingLanguage | undefined =>
  enumFromLabel(PROGRAMMING_LANGUAGE_LABELS, label)

const publicServerWhere = {
  identifier: { not: EXAMPLE_SERVER_IDENTIFIER },
} satisfies Prisma.McpServerWhereInput

const transformInclude = {
  additionalTypes: true,
  maintainers: true,
  keywords: true,
  operatingSystems: true,
  programmingLanguages: true,
  features: true,
} satisfies Prisma.McpServerInclude

type McpServerForTransform = Prisma.McpServerGetPayload<{ include: typeof transformInclude }>

export const serverListInclude = {
  ...transformInclude,
  reviews: { where: { isApproved: true }, select: { isHelpful: true } },
  githubStars: { select: { starCount: true } },
  _count: { select: { mcpTools: true } },
  upstream: { select: upstreamSummarySelect },
} satisfies Prisma.McpServerInclude

export type ReviewWithAuthor = Prisma.ReviewGetPayload<{
  include: {
    author: {
      select: {
        id: true
        name: true
        image: true
      }
    }
  }
}>

export interface AggregateRating {
  helpfulCount: number
  unhelpfulCount: number
  totalReviews: number
  netVotes: number
}

export interface MCPServerWithReviewSummary extends MCPServer {
  aggregateRating: AggregateRating
  githubStars?: number
  toolCount?: number
  upstream?: UpstreamSummary | null
}

export function calculateAggregateRating(reviews: { isHelpful: boolean }[]): AggregateRating {
  if (reviews.length === 0) {
    return {
      helpfulCount: 0,
      unhelpfulCount: 0,
      totalReviews: 0,
      netVotes: 0,
    }
  }

  const helpfulCount = reviews.filter((review) => review.isHelpful).length
  const unhelpfulCount = reviews.filter((review) => !review.isHelpful).length
  const netVotes = Math.max(0, helpfulCount - unhelpfulCount)

  return {
    helpfulCount,
    unhelpfulCount,
    totalReviews: reviews.length,
    netVotes,
  }
}

export interface MCPServer {
  "@context"?: string
  "@type"?: string
  "@id"?: string
  "additionalType"?: string[]
  "identifier"?: string
  "name": string
  "description": string
  "keywords"?: string[]
  "license"?: string
  "programmingLanguage"?: string[]
  "codeRepository"?: string
  "url"?: string
  "softwareHelp"?: {
    "@type": "CreativeWork"
    "url": string
    "name": string
  }
  "maintainer"?: Array<{
    "@type": string
    "name": string
    "identifier"?: string
    "url"?: string
  }>
  "datePublished"?: string
  "applicationCategory"?: string
  "operatingSystem"?: string[]
  "featureList"?: string[]
  "installationConfig"?: any
  "tokenCount"?: number | null
}

export function transformPrismaToMCPServer(server: McpServerForTransform): MCPServer {
  return {
    "@context": server.context,
    "@type": server.type,
    "@id": server.uri,
    "additionalType": server.additionalTypes.map((at) => ADDITIONAL_TYPE_URLS[at.type]),
    "identifier": server.identifier,
    "name": server.name,
    "description": server.description,
    "keywords": server.keywords.map((k) => k.keyword),
    "license": server.license as string | undefined,
    "programmingLanguage": server.programmingLanguages.map((pl) => PROGRAMMING_LANGUAGE_LABELS[pl.programmingLanguage]),
    "codeRepository": server.codeRepository,
    "url": server.url || undefined,
    "softwareHelp": server.softwareHelpUrl
      ? {
          "@type": "CreativeWork",
          "url": server.softwareHelpUrl,
          "name": server.softwareHelpName || "Documentation",
        }
      : undefined,
    "maintainer": server.maintainers.map((m) => ({
      "@type": m.type,
      "name": m.name,
      "identifier": m.identifier || undefined,
      "url": m.url || undefined,
    })),
    "datePublished": server.datePublished?.toISOString().split("T")[0],
    "applicationCategory": server.applicationCategory,
    "operatingSystem": server.operatingSystems.map((os) => OPERATING_SYSTEM_LABELS[os.operatingSystem]),
    "featureList": server.features.map((f) => f.feature),
    "installationConfig": server.installationConfig,
    "tokenCount": server.tokenCount,
  }
}

export interface GetMCPServersParams {
  page?: number
  limit?: number
  search?: string
  sortBy?: "recommended" | "alphabetical" | "rating-desc" | "stars-desc" | "tools-desc" | "date-newest" | "date-oldest"
  hasInstallation?: boolean
  isRemote?: boolean
}

export interface PaginatedMCPServers {
  servers: MCPServerWithReviewSummary[]
  totalCount: number
  totalPages: number
  currentPage: number
}

export async function getPaginatedMCPServers({
  page = 1,
  limit = 18,
  search = "",
  sortBy = "recommended",
  hasInstallation,
  isRemote,
}: GetMCPServersParams): Promise<PaginatedMCPServers> {
  const skip = (page - 1) * limit

  const baseConditions: Prisma.McpServerWhereInput[] = [publicServerWhere]
  if (hasInstallation) {
    baseConditions.push({ installationConfig: { not: Prisma.DbNull } })
  }
  if (isRemote) {
    baseConditions.push({ url: { not: null } })
  }

  const searchConditions: Prisma.McpServerWhereInput = search
    ? {
        AND: [
          ...baseConditions,
          {
            OR: [
              { name: { contains: search, mode: Prisma.QueryMode.insensitive } },
              { description: { contains: search, mode: Prisma.QueryMode.insensitive } },
              { keywords: { some: { keyword: { contains: search, mode: Prisma.QueryMode.insensitive } } } },
              { features: { some: { feature: { contains: search, mode: Prisma.QueryMode.insensitive } } } },
            ],
          },
        ],
      }
    : { AND: baseConditions }

  let orderBy: Prisma.McpServerOrderByWithRelationInput[] = [{ name: "asc" }]
  const needsInMemorySort =
    sortBy === "rating-desc" || sortBy === "recommended" || sortBy === "tools-desc" || sortBy === "stars-desc"

  switch (sortBy) {
    case "date-newest":
      orderBy = [{ datePublished: { sort: "desc", nulls: "last" } }]
      break
    case "date-oldest":
      orderBy = [{ datePublished: { sort: "asc", nulls: "last" } }]
      break
  }

  // Prisma cannot filter on "non-empty JSON object", so the installation filter runs in memory after fetching.
  const needsInMemoryFilter = hasInstallation === true
  const needsInMemoryProcessing = needsInMemorySort || needsInMemoryFilter

  const totalCount = await prisma.mcpServer.count({
    where: searchConditions,
  })

  const servers = await prisma.mcpServer.findMany({
    where: searchConditions,
    include: serverListInclude,
    orderBy,
    ...(needsInMemoryProcessing ? {} : { skip, take: limit }),
  })

  let transformedServers = servers.map((server) => {
    return {
      ...transformPrismaToMCPServer(server),
      aggregateRating: calculateAggregateRating(server.reviews),
      githubStars: server.githubStars?.starCount,
      toolCount: server._count.mcpTools,
      installationConfig: server.installationConfig,
      upstream: toUpstreamSummary(server.upstream),
    }
  })

  if (hasInstallation) {
    transformedServers = transformedServers.filter((server) => hasInstallationConfig(server.installationConfig))
  }

  const byName = (a: MCPServerWithReviewSummary, b: MCPServerWithReviewSummary) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })

  if (sortBy === "rating-desc") {
    transformedServers.sort((a, b) => {
      if (b.aggregateRating.netVotes !== a.aggregateRating.netVotes) {
        return b.aggregateRating.netVotes - a.aggregateRating.netVotes
      }
      if (b.aggregateRating.totalReviews !== a.aggregateRating.totalReviews) {
        return b.aggregateRating.totalReviews - a.aggregateRating.totalReviews
      }
      return byName(a, b)
    })
  } else if (sortBy === "tools-desc") {
    transformedServers.sort((a, b) => (b.toolCount || 0) - (a.toolCount || 0) || byName(a, b))
  } else if (sortBy === "recommended") {
    // Remote servers first, then servers with an mcp.json, then the rest; within each group by tools × stars.
    const getCategory = (server: MCPServerWithReviewSummary) => {
      if (server.url) return 0
      if (hasInstallationConfig(server.installationConfig)) return 1
      return 2
    }
    const getScore = (server: MCPServerWithReviewSummary) => {
      const stars = server.githubStars || 0
      const tools = server.toolCount || 0
      return tools > 0 ? tools * stars : stars
    }
    transformedServers.sort((a, b) => getCategory(a) - getCategory(b) || getScore(b) - getScore(a) || byName(a, b))
  } else if (sortBy === "alphabetical") {
    transformedServers.sort(byName)
  } else if (sortBy === "stars-desc") {
    transformedServers.sort((a, b) => (b.githubStars || 0) - (a.githubStars || 0) || byName(a, b))
  } else if (sortBy === "date-newest" || sortBy === "date-oldest") {
    const missingDate = sortBy === "date-newest" ? 0 : Date.now()
    const direction = sortBy === "date-newest" ? -1 : 1
    const timeOf = (server: MCPServerWithReviewSummary) =>
      server.datePublished ? new Date(server.datePublished).getTime() : missingDate
    transformedServers.sort((a, b) => direction * (timeOf(a) - timeOf(b)) || byName(a, b))
  }

  const total = needsInMemoryProcessing ? transformedServers.length : totalCount
  if (needsInMemoryProcessing) {
    transformedServers = transformedServers.slice(skip, skip + limit)
  }

  return {
    servers: transformedServers,
    totalCount: total,
    totalPages: Math.ceil(total / limit),
    currentPage: page,
  }
}

function hasInstallationConfig(config: unknown): boolean {
  return config !== null && typeof config === "object" && Object.keys(config).length > 0
}

export async function getAllMCPServers(): Promise<MCPServerWithReviewSummary[]> {
  const servers = await prisma.mcpServer.findMany({
    where: publicServerWhere,
    include: serverListInclude,
    orderBy: [{ name: "asc" }],
  })

  return servers.map((server) => ({
    ...transformPrismaToMCPServer(server),
    aggregateRating: calculateAggregateRating(server.reviews),
    githubStars: server.githubStars?.starCount,
    toolCount: server._count.mcpTools,
  }))
}

export async function getMCPServerWithReviews(identifier: string) {
  const decodedIdentifier = safeDecodeURIComponent(identifier)
  if (decodedIdentifier === null) {
    return null
  }

  const server = await prisma.mcpServer.findUnique({
    where: {
      identifier: decodedIdentifier,
    },
    include: {
      additionalTypes: true,
      maintainers: true,
      keywords: true,
      operatingSystems: true,
      programmingLanguages: true,
      features: true,
      reviews: {
        where: {
          isApproved: true,
        },
        include: {
          author: {
            select: {
              id: true,
              name: true,
              image: true,
            },
          },
        },
        orderBy: {
          datePublished: "desc",
        },
      },
      githubStars: {
        select: {
          starCount: true,
        },
      },
      githubReadme: {
        select: {
          content: true,
          encoding: true,
          sha: true,
          lastChecked: true,
          id: true,
          mcpServerId: true,
          size: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      mcpTools: {
        orderBy: {
          name: "asc",
        },
      },
    },
  })

  if (!server) {
    return null
  }

  return {
    server: transformPrismaToMCPServer(server),
    serverId: server.id,
    reviews: server.reviews,
    aggregateRating: calculateAggregateRating(server.reviews),
    githubStars: server.githubStars?.starCount,
    githubReadme: server.githubReadme,
    mcpTools: server.mcpTools,
  }
}

export async function addReview({
  mcpServerId,
  authorId,
  name,
  reviewBody,
  isHelpful,
}: {
  mcpServerId: string
  authorId: string
  name: string
  reviewBody: string
  isHelpful: boolean
}) {
  try {
    const review = await prisma.review.create({
      data: {
        name,
        reviewBody,
        isHelpful,
        authorId,
        mcpServerId,
        isPending: true,
        isApproved: false,
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    })

    return review
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiException(409, { message: "You have already reviewed this server" })
    }
    throw error
  }
}

export async function updateReview(
  reviewId: string,
  {
    name,
    reviewBody,
    isHelpful,
  }: {
    name: string
    reviewBody: string
    isHelpful: boolean
  },
) {
  return prisma.review.update({
    where: {
      id: reviewId,
    },
    data: {
      name,
      reviewBody,
      isHelpful,
      datePublished: new Date(),
      isPending: true,
      isApproved: false,
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          image: true,
        },
      },
    },
  })
}

export async function deleteReview(reviewId: string, userId: string) {
  const review = await prisma.review.findUnique({
    where: {
      id: reviewId,
    },
  })

  if (!review) {
    throw new ApiException(404, { message: "Review not found" })
  }

  if (review.authorId !== userId) {
    throw new ApiException(403, { message: "You can only delete your own reviews" })
  }

  await prisma.review.delete({
    where: {
      id: reviewId,
      authorId: userId,
    },
  })

  return { success: true }
}

export async function hasUserReviewed(userId: string, mcpServerId: string) {
  try {
    const existingReview = await prisma.review.findUnique({
      where: {
        authorId_mcpServerId: {
          authorId: userId,
          mcpServerId: mcpServerId,
        },
      },
    })

    return existingReview
  } catch (error) {
    console.error("Error checking user review:", error)
    return null
  }
}

export async function deleteMCPServer(identifier: string): Promise<void> {
  const decodedIdentifier = safeDecodeURIComponent(identifier)
  const server = decodedIdentifier
    ? await prisma.mcpServer.findUnique({ where: { identifier: decodedIdentifier }, select: { id: true } })
    : null

  if (!server) {
    throw new ApiException(404, { message: "MCP server not found" })
  }

  await prisma.mcpServer.delete({
    where: {
      id: server.id,
    },
  })
}

export async function getPendingReviews() {
  return prisma.review.findMany({
    where: {
      isPending: true,
    },
    include: {
      author: {
        select: {
          id: true,
          name: true,
          image: true,
          email: true,
        },
      },
      mcpServer: {
        select: {
          id: true,
          name: true,
          identifier: true,
        },
      },
    },
    orderBy: {
      datePublished: "desc",
    },
  })
}

export async function approveReview(reviewId: string, adminUserId: string) {
  const review = await prisma.review.update({
    where: { id: reviewId },
    data: {
      isPending: false,
      isApproved: true,
      approvedBy: adminUserId,
      approvedAt: new Date(),
    },
  })
  return { success: true, review }
}

export async function deleteReviewAndBlockUser(reviewId: string, adminUserId: string, shouldBlockUser = false) {
  const review = await prisma.review.findUnique({
    where: { id: reviewId },
    select: {
      authorId: true,
      author: {
        select: {
          email: true,
          role: true,
        },
      },
    },
  })

  if (!review) {
    throw new ApiException(404, { message: "Review not found" })
  }

  if (shouldBlockUser) {
    if (review.authorId === adminUserId) {
      throw new ApiException(400, { message: "You cannot block yourself" })
    }
    if (review.author.role === UserRole.ADMIN) {
      throw new ApiException(403, { message: "Admin users cannot be blocked" })
    }
  }

  const deleteOperation: Prisma.PrismaPromise<unknown> = prisma.review.delete({ where: { id: reviewId } })
  await prisma.$transaction([deleteOperation, ...(shouldBlockUser ? blockUserOperations(review.authorId) : [])])

  return {
    success: true,
    userBlocked: shouldBlockUser,
    reviewAuthor: review.author.email,
  }
}

export interface RegistryMetrics {
  totalServers: number
  totalTools: number
  serversWithInstallation: number
  remoteServers: number
}

export async function getRegistryMetrics(): Promise<RegistryMetrics> {
  const [totalServers, totalTools, serversWithConfig, remoteServers] = await Promise.all([
    prisma.mcpServer.count({ where: publicServerWhere }),
    prisma.mcpServerTool.count({ where: { mcpServer: publicServerWhere } }),
    prisma.mcpServer.findMany({
      where: { ...publicServerWhere, installationConfig: { not: Prisma.DbNull } },
      select: { installationConfig: true },
    }),
    prisma.mcpServer.count({ where: { ...publicServerWhere, url: { not: null } } }),
  ])

  return {
    totalServers,
    totalTools,
    serversWithInstallation: serversWithConfig.filter((server) => hasInstallationConfig(server.installationConfig))
      .length,
    remoteServers,
  }
}
