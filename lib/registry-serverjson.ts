import { getClientIp, UNKNOWN_CLIENT_IP } from "@/lib/client-ip"
import { prisma } from "@/lib/prisma"
import { checkIpRateLimit, createRateLimitError, type RateLimitConfig } from "@/lib/rate-limiting"
import {
  calculateAggregateRating,
  EXAMPLE_SERVER_IDENTIFIER,
  serverListInclude,
  transformPrismaToMCPServer,
  type AggregateRating,
  type MCPServer,
} from "@/lib/registry"
import {
  deriveRemotes,
  NPM_SPEC_PATTERN,
  officialServerUrl,
  parseInstallationConfig,
  PYPI_SPEC_PATTERN,
  withoutNpxYes,
  type InstallationConfig,
  type RegistryRemote,
} from "@/lib/registry-install-config"
import { hasCompletedFullSync, toUpstreamSummary, type UpstreamSummary } from "@/lib/registry-upstream"
import { compareStrings, safeDecodeURIComponent } from "@/lib/utils"
import { Prisma } from "@prisma/client"
import { cacheLife, cacheTag } from "next/cache"
import { NextRequest, NextResponse } from "next/server"
import { createHash } from "node:crypto"
import "server-only"
import { z } from "zod"

const SERVER_JSON_SCHEMA_URL = "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json"
export const BIOCONTEXT_META_KEY = "ai.biocontext/registry"

const DESCRIPTION_MAX_LENGTH = 100
const TITLE_MAX_LENGTH = 100
const NAME_PATTERN = /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/
const EXACT_NPM_VERSION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9.+_-]*$/
const EXACT_PYPI_VERSION_PATTERN = /^[A-Za-z0-9][A-Za-z0-9.+!_-]*$/

/**
 * Names under which a server is already published in the official MCP Registry, keyed by our lowercased identifier.
 * Matched on 2026-12-08 by repository URL or remote URL. Used only until the first full sync with the official
 * registry has finished; after that the stored upstream match decides.
 */
const OFFICIAL_REGISTRY_NAMES: Record<string, string> = {
  "cafferychen777/chatspatial": "io.github.cafferychen777/chatspatial",
  "cyanheads/biorxiv-mcp-server": "io.github.cyanheads/biorxiv-mcp-server",
  "cyanheads/cdc-health-mcp-server": "io.github.cyanheads/cdc-health-mcp-server",
  "cyanheads/clinicaltrialsgov-mcp-server": "io.github.cyanheads/clinicaltrialsgov-mcp-server",
  "cyanheads/gnomad-genetics-mcp-server": "io.github.cyanheads/gnomad-genetics-mcp-server",
  "cyanheads/openfda-mcp-server": "io.github.cyanheads/openfda-mcp-server",
  "cyanheads/pharmacogenomics-guidelines-mcp-server": "io.github.cyanheads/pharmacogenomics-guidelines-mcp-server",
  "cyanheads/protein-mcp-server": "io.github.cyanheads/protein-mcp-server",
  "cyanheads/pubchem-mcp-server": "io.github.cyanheads/pubchem-mcp-server",
  "cyanheads/pubmed-mcp-server": "io.github.cyanheads/pubmed-mcp-server",
  "cyanheads/who-gho-mcp-server": "io.github.cyanheads/who-gho-mcp-server",
  "ebi-wp/ebisearch-mcp": "io.github.ebi-wp/ebisearch-mcp",
  "galaxyproject/galaxy-mcp": "io.github.galaxyproject/galaxy-mcp",
  "helena-bioinformatics/ask-helena-mcp": "io.github.helena-bioinformatics/ask-helena",
  "helena-bioinformatics/folklore-mcp": "io.github.helena-bioinformatics/folklore",
  "helena-bioinformatics/noodle-mcp": "io.github.helena-bioinformatics/noodle",
  "maxmlang/cxg-census-mcp": "io.github.MaxMLang/cxg-census-mcp",
  "meringlab/string-mcp": "org.string-db/string-mcp",
  "mims-harvard/tooluniverse": "io.github.mims-harvard/tooluniverse",
  "musharna/breedsim-mcp": "io.github.musharna/breedsim-mcp",
  "musharna/data-aggregator-mcp": "io.github.musharna/data-aggregator-mcp",
  "musharna/phylokit-mcp": "io.github.musharna/phylokit-mcp",
  "musharna/plant-genomics-mcp": "io.github.musharna/plant-genomics-mcp",
  "musharna/plantcv-mcp": "io.github.musharna/plantcv-mcp",
  "omophub/omophub-mcp": "io.github.OMOPHub/omophub-mcp",
  "onlygoodantibodies/oga_website_public": "io.github.onlygoodantibodies/oga-antibodies",
  "pepbank/peptide-research-mcp": "io.pepbank/pepbank",
  "rewire-bio/genomics-mcp": "io.github.rewire-bio/genomics-mcp",
}

export interface RegistryInput {
  name: string
  description?: string
  isSecret?: boolean
  default?: string
  placeholder?: string
}

export interface RegistryArgument {
  type: "positional" | "named"
  name?: string
  value?: string
}

export interface RegistryPackage {
  registryType: "npm" | "pypi"
  registryBaseUrl: string
  identifier: string
  version?: string
  runtimeHint: "npx" | "uvx"
  transport: { type: "stdio" }
  runtimeArguments?: RegistryArgument[]
  packageArguments?: RegistryArgument[]
  environmentVariables?: RegistryInput[]
}

export interface BioContextServerMeta {
  verified: boolean
  identifier: string
  pageUrl: string
  officialRegistryUrl?: string
  description: string
  license?: string
  maintainers: { type: string; name: string; identifier?: string; url?: string }[]
  keywords: string[]
  applicationCategory?: string
  operatingSystems: string[]
  programmingLanguages: string[]
  features: string[]
  additionalTypes: string[]
  datePublished?: string
  documentation?: { name: string; url: string }
  tokenCount?: number
  installationConfig?: unknown
}

export interface ServerDetail {
  $schema: string
  name: string
  title: string
  description: string
  version: string
  repository?: { url: string; source: string }
  websiteUrl?: string
  packages?: RegistryPackage[]
  remotes?: RegistryRemote[]
  _meta: { [BIOCONTEXT_META_KEY]: BioContextServerMeta }
}

export interface BioContextResponseMeta {
  status: "active" | "deprecated"
  statusMessage?: string
  upstream?: UpstreamSummary
  publishedAt: string
  updatedAt: string
  isLatest: true
  aggregateRating: AggregateRating
  githubStars: number | null
  toolCount: number
  toolsUrl: string
}

export interface ServerResponse {
  server: ServerDetail
  _meta: { [BIOCONTEXT_META_KEY]: BioContextResponseMeta }
}

export interface ServerList {
  servers: ServerResponse[]
  metadata: { count: number; nextCursor?: string }
}

const serverJsonInclude = {
  ...serverListInclude,
  additionalTypes: { orderBy: { type: "asc" } },
  maintainers: { orderBy: { id: "asc" } },
  keywords: { orderBy: { keyword: "asc" } },
  operatingSystems: { orderBy: { operatingSystem: "asc" } },
  programmingLanguages: { orderBy: { programmingLanguage: "asc" } },
  features: { orderBy: { id: "asc" } },
} satisfies Prisma.McpServerInclude

type McpServerForServerJson = Prisma.McpServerGetPayload<{ include: typeof serverJsonInclude }>

export function getSiteBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_BASE_URL || "https://biocontext.ai").replace(/\/+$/, "")
}

export function truncateDescription(text: string, maxLength: number = DESCRIPTION_MAX_LENGTH): string {
  const normalized = text.replace(/\s+/g, " ").trim()
  if (normalized.length <= maxLength) return normalized

  const room = normalized.slice(0, maxLength - 1)
  const lastSpace = room.lastIndexOf(" ")
  const cut = lastSpace > maxLength / 2 ? room.slice(0, lastSpace) : room
  return `${cut.replace(/[\s.,;:!?(\-–—]+$/, "")}…`
}

function sanitizeNamePart(value: string, allowed: RegExp): string {
  return value.replace(allowed, "-").replace(/^-+|-+$/g, "") || "unknown"
}

function parseRepositoryUrl(codeRepository: string): { url: string; source: string; host: string } | null {
  try {
    const parsed = new URL(codeRepository)
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "")
    const path = parsed.pathname.replace(/\.git$/, "").replace(/\/+$/, "")
    const source = host === "github.com" ? "github" : host === "gitlab.com" ? "gitlab" : host
    return { url: `${parsed.protocol}//${parsed.host}${path}`, source, host }
  } catch {
    return null
  }
}

function namespaceForHost(host: string | undefined): string {
  if (!host || host === "github.com") return "io.github"
  if (host === "gitlab.com") return "io.gitlab"
  return host.split(".").reverse().join(".")
}

export interface UpstreamNaming {
  upstream?: UpstreamSummary | null
  useStaticNames?: boolean
}

function liveUpstream(upstream: UpstreamSummary | null | undefined): UpstreamSummary | null {
  return upstream && upstream.status !== "deleted" ? upstream : null
}

export function deriveRegistryName(
  identifier: string,
  codeRepository?: string,
  { upstream, useStaticNames = true }: UpstreamNaming = {},
): { name: string; verified: boolean } {
  const matched = liveUpstream(upstream)
  if (matched) return { name: matched.name, verified: true }
  const official = useStaticNames && !upstream ? OFFICIAL_REGISTRY_NAMES[identifier.toLowerCase()] : undefined
  if (official) return { name: official, verified: true }

  const [owner, ...rest] = identifier.split("/")
  const host = codeRepository ? parseRepositoryUrl(codeRepository)?.host : undefined
  const namespace = `${namespaceForHost(host)}.${sanitizeNamePart(owner, /[^a-zA-Z0-9-]/g)}`
  const repo = sanitizeNamePart(rest.join("-"), /[^a-zA-Z0-9._-]/g)
  return { name: `${namespace}/${repo}`.slice(0, 200), verified: false }
}

const SECRET_NAME_PATTERN = /KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i
const PLACEHOLDER_PATTERN = /your|add_|here|<|>|xxx|changeme|replace/i

function toEnvironmentVariables(env: InstallationConfig["env"]): RegistryInput[] | undefined {
  if (!env) return undefined
  const variables = Object.entries(env)
    .sort(([a], [b]) => compareStrings(a, b))
    .map(([name, rawValue]): RegistryInput => {
      const value = String(rawValue)
      const isPlaceholder = value === "" || PLACEHOLDER_PATTERN.test(value)
      if (SECRET_NAME_PATTERN.test(name)) {
        return { name, isSecret: true, ...(isPlaceholder && value ? { placeholder: value } : {}) }
      }
      return isPlaceholder ? { name, ...(value ? { placeholder: value } : {}) } : { name, default: value }
    })
  return variables.length > 0 ? variables : undefined
}

const UVX_RUNTIME_OPTIONS = new Set(["--python", "--with"])

function packageVersion(version: string | undefined): string | undefined {
  return version && version !== "latest" ? version : undefined
}

function positionalArguments(args: string[]): RegistryArgument[] | undefined {
  if (args.some((arg) => arg.startsWith("-"))) return undefined
  return args.length > 0 ? args.map((value) => ({ type: "positional", value })) : []
}

function toUvxPackage(args: string[], env: InstallationConfig["env"]): RegistryPackage | null {
  const runtimeArguments: RegistryArgument[] = []
  let index = 0
  while (index < args.length && args[index].startsWith("-")) {
    const option = args[index]
    const value = args[index + 1]
    if (!UVX_RUNTIME_OPTIONS.has(option) || !value || value.startsWith("-")) return null
    runtimeArguments.push({ type: "named", name: option, value })
    index += 2
  }

  const spec = args[index]?.match(PYPI_SPEC_PATTERN)
  if (!spec || spec[2] || (spec[3] && spec[3] !== "==" && spec[3] !== "@")) return null
  if (spec[4] && !EXACT_PYPI_VERSION_PATTERN.test(spec[4])) return null
  const packageArguments = positionalArguments(args.slice(index + 1))
  if (packageArguments === undefined) return null

  const version = packageVersion(spec[4])
  const environmentVariables = toEnvironmentVariables(env)
  return {
    registryType: "pypi",
    registryBaseUrl: "https://pypi.org",
    identifier: spec[1],
    ...(version ? { version } : {}),
    runtimeHint: "uvx",
    transport: { type: "stdio" },
    ...(runtimeArguments.length > 0 ? { runtimeArguments } : {}),
    ...(packageArguments.length > 0 ? { packageArguments } : {}),
    ...(environmentVariables ? { environmentVariables } : {}),
  }
}

function toNpxPackage(args: string[], env: InstallationConfig["env"]): RegistryPackage | null {
  const rest = withoutNpxYes(args)
  const spec = rest[0]?.match(NPM_SPEC_PATTERN)
  if (!spec || spec[1] === "mcp-remote") return null
  if (spec[2] && !EXACT_NPM_VERSION_PATTERN.test(spec[2])) return null
  const packageArguments = positionalArguments(rest.slice(1))
  if (packageArguments === undefined) return null

  const version = packageVersion(spec[2])
  const environmentVariables = toEnvironmentVariables(env)
  return {
    registryType: "npm",
    registryBaseUrl: "https://registry.npmjs.org",
    identifier: spec[1],
    ...(version ? { version } : {}),
    runtimeHint: "npx",
    transport: { type: "stdio" },
    ...(packageArguments.length > 0 ? { packageArguments } : {}),
    ...(environmentVariables ? { environmentVariables } : {}),
  }
}

export function derivePackages(installationConfig: unknown): RegistryPackage[] {
  const config = parseInstallationConfig(installationConfig)
  if (!config?.command || !config.args) return []
  if (config.command === "uvx") {
    const pkg = toUvxPackage(config.args, config.env)
    return pkg ? [pkg] : []
  }
  if (config.command === "npx") {
    const pkg = toNpxPackage(config.args, config.env)
    return pkg ? [pkg] : []
  }
  return []
}

function isHttpUrl(value: string | undefined): value is string {
  if (!value) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === "https:" || parsed.protocol === "http:"
  } catch {
    return false
  }
}

function deriveVersion(server: Omit<ServerDetail, "version">): string {
  const digest = createHash("sha256").update(JSON.stringify(server)).digest("hex").slice(0, 12)
  const identifier = /^\d+$/.test(digest) ? `h${digest.slice(1)}` : digest
  return `0.0.0-bc.${identifier}`
}

export function serverPageUrl(identifier: string, baseUrl: string = getSiteBaseUrl()): string {
  return `${baseUrl}/registry/${identifier.split("/").map(encodeURIComponent).join("/")}`
}

export function serverApiUrl(name: string, baseUrl: string = getSiteBaseUrl()): string {
  return `${baseUrl}/api/v0.1/servers/${encodeURIComponent(name)}/versions/latest`
}

export function serverToolsUrl(name: string, baseUrl: string = getSiteBaseUrl()): string {
  return `${baseUrl}/api/v0.1/x/ai.biocontext/tools/${encodeURIComponent(name)}`
}

function applyRemoteTransport(
  remotes: RegistryRemote[],
  serverUrl: string | undefined,
  remoteTransport: string | null | undefined,
): RegistryRemote[] {
  if (!serverUrl || (remoteTransport !== "streamable-http" && remoteTransport !== "sse")) return remotes
  const target = serverUrl.trim().replace(/\/+$/, "").toLowerCase()
  return remotes.map((remote) =>
    remote.url.replace(/\/+$/, "").toLowerCase() === target ? { ...remote, type: remoteTransport } : remote,
  )
}

export interface ServerDetailOptions extends UpstreamNaming {
  remoteTransport?: string | null
}

function toServerDetail(
  server: MCPServer,
  identifier: string,
  baseUrl: string = getSiteBaseUrl(),
  options: ServerDetailOptions = {},
): ServerDetail {
  const { name, verified } = deriveRegistryName(identifier, server.codeRepository, options)
  const upstream = liveUpstream(options.upstream)
  const repository = server.codeRepository ? parseRepositoryUrl(server.codeRepository) : null
  const pageUrl = serverPageUrl(identifier, baseUrl)
  const packages = derivePackages(server.installationConfig)
  const remotes = applyRemoteTransport(
    deriveRemotes(server.url, server.installationConfig),
    server.url,
    options.remoteTransport,
  )
  const documentationUrl = isHttpUrl(server.softwareHelp?.url) ? server.softwareHelp.url : undefined

  const meta: BioContextServerMeta = {
    verified,
    identifier,
    pageUrl,
    ...(verified ? { officialRegistryUrl: officialServerUrl(name) } : {}),
    description: server.description.trim(),
    ...(server.license ? { license: server.license } : {}),
    maintainers: (server.maintainer ?? []).map((maintainer) => ({
      type: maintainer["@type"],
      name: maintainer.name,
      ...(maintainer.identifier ? { identifier: maintainer.identifier } : {}),
      ...(maintainer.url ? { url: maintainer.url } : {}),
    })),
    keywords: server.keywords ?? [],
    ...(server.applicationCategory ? { applicationCategory: server.applicationCategory } : {}),
    operatingSystems: server.operatingSystem ?? [],
    programmingLanguages: server.programmingLanguage ?? [],
    features: server.featureList ?? [],
    additionalTypes: server.additionalType ?? [],
    ...(server.datePublished ? { datePublished: server.datePublished } : {}),
    ...(documentationUrl
      ? { documentation: { name: server.softwareHelp?.name ?? "Documentation", url: documentationUrl } }
      : {}),
    ...(typeof server.tokenCount === "number" ? { tokenCount: server.tokenCount } : {}),
    ...(server.installationConfig ? { installationConfig: server.installationConfig } : {}),
  }

  const detail: Omit<ServerDetail, "version"> = {
    $schema: SERVER_JSON_SCHEMA_URL,
    name,
    title: server.name.trim().slice(0, TITLE_MAX_LENGTH) || name,
    description: truncateDescription(server.description) || server.name.slice(0, DESCRIPTION_MAX_LENGTH),
    ...(repository ? { repository: { url: repository.url, source: repository.source } } : {}),
    websiteUrl: documentationUrl ?? pageUrl,
    ...(packages.length > 0 ? { packages } : {}),
    ...(remotes.length > 0 ? { remotes } : {}),
    _meta: { [BIOCONTEXT_META_KEY]: meta },
  }

  const version = upstream?.version || deriveVersion(detail)
  const { _meta, ...rest } = detail
  return { ...rest, version, _meta }
}

function latestDate(...dates: (Date | null | undefined)[]): Date {
  return new Date(Math.max(...dates.map((date) => date?.getTime() ?? 0)))
}

function holdsUpstreamName(upstream: UpstreamSummary, registryName: string | null): boolean {
  return upstream.status === "deleted" || upstream.name.toLowerCase() === registryName?.toLowerCase()
}

function toServerResponse(server: McpServerForServerJson, baseUrl: string, useStaticNames: boolean): ServerResponse {
  const summary = toUpstreamSummary(server.upstream)
  const upstream = summary && holdsUpstreamName(summary, server.registryName) ? summary : null
  const detail = toServerDetail(transformPrismaToMCPServer(server), server.identifier, baseUrl, {
    upstream,
    useStaticNames,
    remoteTransport: server.remoteTransport,
  })
  const deprecated = upstream?.status === "deprecated"
  const updatedAt = latestDate(
    server.contentUpdatedAt ?? server.updatedAt,
    upstream ? server.upstream?.upstreamUpdatedAt : null,
    server.upstream?.matchedAt,
  )
  return {
    server: detail,
    _meta: {
      [BIOCONTEXT_META_KEY]: {
        status: deprecated ? "deprecated" : "active",
        ...(deprecated && upstream.statusMessage ? { statusMessage: upstream.statusMessage } : {}),
        ...(upstream ? { upstream } : {}),
        publishedAt: server.createdAt.toISOString(),
        updatedAt: updatedAt.toISOString(),
        isLatest: true,
        aggregateRating: calculateAggregateRating(server.reviews),
        githubStars: server.githubStars?.starCount ?? null,
        toolCount: server._count.mcpTools,
        toolsUrl: serverToolsUrl(detail.name, baseUrl),
      },
    },
  }
}

export async function getRegistryServerResponses(): Promise<ServerResponse[]> {
  "use cache"
  cacheLife("hours")
  cacheTag("registry:list")

  const servers = await prisma.mcpServer.findMany({
    where: { identifier: { not: EXAMPLE_SERVER_IDENTIFIER } },
    include: serverJsonInclude,
    orderBy: { createdAt: "asc" },
  })

  const useStaticNames = !(await hasCompletedFullSync())
  const baseUrl = getSiteBaseUrl()
  const seen = new Set<string>()
  const responses: ServerResponse[] = []
  for (const server of servers) {
    const response = toServerResponse(server, baseUrl, useStaticNames)
    const key = response.server.name.toLowerCase()
    if (seen.has(key) || !NAME_PATTERN.test(response.server.name)) {
      console.error(`Skipping server ${server.identifier}: registry name ${response.server.name} is invalid or taken`)
      continue
    }
    seen.add(key)
    responses.push(response)
  }

  return responses.sort((a, b) => compareStrings(a.server.name, b.server.name))
}

export function findServerResponse(servers: ServerResponse[], name: string): ServerResponse | undefined {
  const target = name.toLowerCase()
  return (
    servers.find((entry) => entry.server.name.toLowerCase() === target) ??
    servers.find((entry) => entry.server._meta[BIOCONTEXT_META_KEY].identifier.toLowerCase() === target)
  )
}

export interface RegistryTool {
  name: string
  description: string | null
  inputSchema: unknown
  outputSchema: unknown
}

function parseJsonText(value: string | null): unknown {
  if (!value) return null
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

export async function getRegistryServerTools(identifier: string): Promise<RegistryTool[]> {
  "use cache"
  cacheLife("hours")
  cacheTag("registry:server")

  const tools = await prisma.mcpServerTool.findMany({
    where: { mcpServer: { identifier } },
    orderBy: { id: "asc" },
    select: { name: true, description: true, inputSchema: true, outputSchema: true },
  })

  return tools
    .map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: parseJsonText(tool.inputSchema),
      outputSchema: parseJsonText(tool.outputSchema),
    }))
    .sort((a, b) => compareStrings(a.name, b.name))
}

const DEFAULT_PAGE_LIMIT = 30
const MAX_PAGE_LIMIT = 100

const cursorPayloadSchema = z.object({ after: z.string().min(1).max(512) })

function encodeCursor(after: string): string {
  return Buffer.from(JSON.stringify({ after }), "utf8").toString("base64url")
}

function decodeCursor(cursor: string): string | null {
  try {
    const payload = cursorPayloadSchema.safeParse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")))
    return payload.success ? payload.data.after : null
  } catch {
    return null
  }
}

const listQuerySchema = z.object({
  cursor: z.string().max(2048).optional(),
  limit: z
    .string()
    .regex(/^\d+$/, "limit must be a positive integer")
    .transform(Number)
    .refine((value) => value >= 1, "limit must be at least 1")
    .transform((value) => Math.min(value, MAX_PAGE_LIMIT))
    .optional(),
})

export function parseListQuery<Shape extends z.ZodRawShape>(searchParams: URLSearchParams, extraShape: Shape) {
  const parsed = listQuerySchema.extend(extraShape).safeParse(Object.fromEntries(searchParams))
  if (!parsed.success) {
    return registryError(
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
      400,
    )
  }
  const { cursor, limit } = parsed.data as z.infer<typeof listQuerySchema>
  const after = cursor ? decodeCursor(cursor) : null
  if (cursor && after === null) return registryError("Invalid cursor", 400)
  return { query: parsed.data, limit: limit ?? DEFAULT_PAGE_LIMIT, after }
}

export function paginate<T>(
  items: T[],
  keyOf: (item: T) => string,
  limit: number,
  after: string | null,
): { page: T[]; nextCursor?: string } {
  const exact = after === null ? -1 : items.findIndex((item) => keyOf(item) === after)
  const start =
    after === null ? 0 : exact !== -1 ? exact + 1 : items.findIndex((item) => compareStrings(keyOf(item), after) > 0)
  if (start === -1 || start >= items.length) return { page: [] }
  const page = items.slice(start, start + limit)
  const hasMore = start + limit < items.length
  return { page, ...(hasMore && page.length > 0 ? { nextCursor: encodeCursor(keyOf(page[page.length - 1])) } : {}) }
}

export const REGISTRY_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Max-Age": "86400",
}

const CACHEABLE = "public, max-age=60, s-maxage=300, stale-while-revalidate=3600"

export function registryJson(body: unknown, status: number = 200, extraHeaders: Record<string, string> = {}) {
  return NextResponse.json(body, {
    status,
    headers: {
      ...REGISTRY_CORS_HEADERS,
      "Cache-Control": status === 200 ? CACHEABLE : "no-store",
      ...extraHeaders,
    },
  })
}

export function registryError(message: string, status: number) {
  return registryJson({ error: message }, status)
}

export function registryOptions() {
  return new NextResponse(null, { status: 204, headers: REGISTRY_CORS_HEADERS })
}

export const REGISTRY_API_RATE_LIMIT: RateLimitConfig = {
  windowMs: 60 * 60 * 1000,
  maxRequests: 1000,
  resourceType: "registry-api",
}

/**
 * Counts the request against a per-IP hourly budget. Requests without a trustworthy client IP and requests made
 * while the rate-limit store is unavailable are let through, because the data itself is public and cached.
 */
export async function enforceRegistryRateLimit(request: NextRequest): Promise<NextResponse | null> {
  try {
    const ip = getClientIp(request.headers)
    if (ip === UNKNOWN_CLIENT_IP) return null
    const result = await checkIpRateLimit(ip, REGISTRY_API_RATE_LIMIT)
    if (result.allowed) return null
    return createRateLimitError(result, { ...REGISTRY_CORS_HEADERS, "Cache-Control": "no-store" })
  } catch (error) {
    console.error("Registry API rate limit check failed:", error)
    return null
  }
}

/**
 * Next.js may hand over a URL-encoded server name either as one segment containing %2F or already split at the
 * decoded slash, so the segments are joined and decoded once before parsing.
 */
export function joinPathSegments(segments: string[] | undefined): string | null {
  if (!segments || segments.length === 0) return null
  return safeDecodeURIComponent(segments.join("/"))
}
