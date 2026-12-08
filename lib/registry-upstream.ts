import { CACHE_TAGS, revalidateRegistry } from "@/lib/cache-tags"
import { logger } from "@/lib/monitoring"
import { isUniqueConstraintError, prisma } from "@/lib/prisma"
import {
  deriveRemotes,
  NPM_SPEC_PATTERN,
  OFFICIAL_REGISTRY_BASE_URL,
  officialServerUrl,
  parseInstallationConfig,
  PYPI_SPEC_PATTERN,
  UVX_VALUE_OPTIONS,
  withoutNpxYes,
} from "@/lib/registry-install-config"
import { readTextWithLimit, RequestBodyTooLargeError } from "@/lib/request-body"
import { compareStrings } from "@/lib/utils"
import { Prisma } from "@prisma/client"
import { cacheLife, cacheTag } from "next/cache"
import "server-only"
import { z } from "zod"

export const OFFICIAL_REGISTRY_SYNC_ID = "official-mcp-registry"
export const OFFICIAL_META_KEY = "io.modelcontextprotocol.registry/official"

const PAGE_LIMIT = 100
const PAGE_TIMEOUT_MS = 20_000
const PAGE_MAX_BYTES = 10 * 1024 * 1024
const FULL_SYNC_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000
const CHECKPOINT_OVERLAP_MS = 10 * 60 * 1000
const LOCK_GRACE_MS = 3 * PAGE_TIMEOUT_MS + 60_000
const USER_AGENT = "biocontext-registry-sync/1.0 (+https://biocontext.ai)"

export type UpstreamStatus = "active" | "deprecated" | "deleted"
export type MatchKind = "repository" | "remote" | "package"
export type SyncMode = "full" | "incremental"

export type UpstreamCandidate = {
  name: string
  version: string
  status: UpstreamStatus
  statusMessage?: string
  publishedAt?: string
  updatedAt?: string
  matchedBy: MatchKind[]
  repositoryUrl?: string
  subfolder?: string
  remoteTransport?: string
  seenInRun: string
}

/** Upstream data shown on our pages and in our server.json output */
export interface UpstreamSummary {
  name: string
  version: string | null
  status: string | null
  statusMessage: string | null
  publishedAt: string | null
  updatedAt: string | null
  url: string
}

const statusSchema = z.enum(["active", "deprecated", "deleted"]).catch("active")

const upstreamRecordSchema = z.looseObject({
  server: z.looseObject({
    name: z.string().min(3).max(200),
    version: z.string().min(1).max(255),
    repository: z
      .looseObject({ url: z.string().optional(), subfolder: z.string().optional() })
      .optional()
      .catch(undefined),
    remotes: z
      .array(z.looseObject({ type: z.string(), url: z.string() }))
      .optional()
      .catch(undefined),
    packages: z
      .array(z.looseObject({ registryType: z.string(), identifier: z.string() }))
      .optional()
      .catch(undefined),
  }),
  _meta: z
    .looseObject({
      [OFFICIAL_META_KEY]: z
        .looseObject({
          status: statusSchema.optional(),
          statusMessage: z.string().optional().catch(undefined),
          publishedAt: z.string().optional().catch(undefined),
          updatedAt: z.string().optional().catch(undefined),
          isLatest: z.boolean().optional().catch(undefined),
        })
        .optional()
        .catch(undefined),
    })
    .optional()
    .catch(undefined),
})

type UpstreamRecord = z.infer<typeof upstreamRecordSchema>

const upstreamPageSchema = z.looseObject({
  servers: z.array(z.unknown()),
  metadata: z.looseObject({ nextCursor: z.string().optional().nullable(), count: z.number().optional() }).optional(),
})

const storedCandidateSchema = z.object({
  name: z.string(),
  version: z.string(),
  status: statusSchema,
  statusMessage: z.string().optional(),
  publishedAt: z.string().optional(),
  updatedAt: z.string().optional(),
  matchedBy: z.array(z.enum(["repository", "remote", "package"])),
  repositoryUrl: z.string().optional(),
  subfolder: z.string().optional(),
  remoteTransport: z.string().optional(),
  seenInRun: z.string(),
})

function parseStoredCandidates(value: unknown): UpstreamCandidate[] {
  const parsed = z.array(storedCandidateSchema).safeParse(value)
  return parsed.success ? parsed.data : []
}

function normalizeRepositoryUrl(value: string | undefined | null): string | null {
  if (!value) return null
  try {
    const parsed = new URL(value.trim().replace(/^git\+/, ""))
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "")
    const segments = parsed.pathname
      .replace(/\.git$/, "")
      .split("/")
      .filter(Boolean)
      .map((segment) => segment.toLowerCase())
    const treeIndex = segments.findIndex((segment) => segment === "tree" || segment === "blob" || segment === "-")
    const path = host === "github.com" ? segments.slice(0, 2) : treeIndex > 0 ? segments.slice(0, treeIndex) : segments
    if (path.length < 2) return null
    return `${host}/${path.join("/")}`
  } catch {
    return null
  }
}

function normalizeRemoteUrl(value: string | undefined | null): string | null {
  if (!value) return null
  try {
    const parsed = new URL(value.trim())
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null
    const path = parsed.pathname.replace(/\/+$/, "")
    return `${parsed.host.toLowerCase()}${path}`.toLowerCase()
  } catch {
    return null
  }
}

function normalizePypiName(name: string): string {
  return name.toLowerCase().replace(/[-_.]+/g, "-")
}

function packageKey(registryType: string, identifier: string): string | null {
  const type = registryType.toLowerCase()
  const id = identifier.trim()
  if (!id) return null
  if (type === "pypi") return `pypi:${normalizePypiName(id)}`
  if (type === "npm") return `npm:${id.toLowerCase()}`
  return null
}

function npmPackageFromArgs(args: string[]): string | null {
  const rest = withoutNpxYes(args)
  const packageOption = rest.findIndex((arg) => arg === "-p" || arg === "--package")
  const spec = packageOption !== -1 ? rest[packageOption + 1] : rest.find((arg) => !arg.startsWith("-"))
  const match = spec?.match(NPM_SPEC_PATTERN)
  if (!match || match[1].toLowerCase() === "mcp-remote") return null
  return match[1]
}

function pypiPackageFromArgs(args: string[]): string | null {
  let from: string | undefined
  let positional: string | undefined
  for (let index = 0; index < args.length; index++) {
    const arg = args[index]
    if (arg.startsWith("--from=")) {
      from = arg.slice("--from=".length)
      continue
    }
    if (UVX_VALUE_OPTIONS.has(arg)) {
      if (arg === "--from") from = args[index + 1]
      index++
      continue
    }
    if (arg.startsWith("-")) continue
    positional = arg
    break
  }
  const spec = (from ?? positional)?.trim()
  if (!spec || /[/:\\]/.test(spec)) return null
  const match = spec.match(PYPI_SPEC_PATTERN)
  return match ? match[1] : null
}

interface ServerMatchKeys {
  repository: string | null
  remotes: string[]
  packages: string[]
}

function extractServerMatchKeys(server: {
  codeRepository: string
  url: string | null
  installationConfig: unknown
}): ServerMatchKeys {
  const remotes = deriveRemotes(server.url, server.installationConfig)
    .map((remote) => normalizeRemoteUrl(remote.url))
    .filter((key): key is string => key !== null)

  const packages: string[] = []
  const config = parseInstallationConfig(server.installationConfig)
  if (config?.command && config.args) {
    const command = config.command.split(/[\\/]/).pop()?.toLowerCase()
    if (command === "npx" || command === "bunx" || command === "pnpx") {
      const name = npmPackageFromArgs(config.args)
      const key = name ? packageKey("npm", name) : null
      if (key) packages.push(key)
    }
    if (command === "uvx" || command === "pipx") {
      const args = command === "pipx" && config.args[0] === "run" ? config.args.slice(1) : config.args
      const name = pypiPackageFromArgs(args)
      const key = name ? packageKey("pypi", name) : null
      if (key) packages.push(key)
    }
  }

  return { repository: normalizeRepositoryUrl(server.codeRepository), remotes: [...new Set(remotes)], packages }
}

interface UpstreamKeys {
  repository: string | null
  remotes: Map<string, string>
  packages: string[]
}

function extractUpstreamKeys(record: UpstreamRecord): UpstreamKeys {
  const remotes = new Map<string, string>()
  for (const remote of record.server.remotes ?? []) {
    const key = normalizeRemoteUrl(remote.url)
    if (key) remotes.set(key, remote.type)
  }
  const packages = (record.server.packages ?? [])
    .map((pkg) => packageKey(pkg.registryType, pkg.identifier))
    .filter((key): key is string => key !== null)
  return { repository: normalizeRepositoryUrl(record.server.repository?.url), remotes, packages }
}

function repoTail(value: string): string {
  return (value.split("/").pop() ?? value).toLowerCase().replace(/[-_.]?mcp(?:[-_.]?server)?$/, "")
}

function candidateScore(candidate: UpstreamCandidate, identifier: string): number {
  let score = 0
  if (candidate.matchedBy.includes("package")) score += 4
  if (candidate.matchedBy.includes("remote")) score += 4
  if (candidate.matchedBy.includes("repository")) score += 2
  if (repoTail(candidate.name) === repoTail(identifier)) score += 1
  if (candidate.status === "active") score += 0.5
  return score
}

const HOST_NAMESPACES: Record<string, string> = { "github.com": "io.github", "gitlab.com": "io.gitlab" }

/**
 * The official registry verifies who owns a namespace and a package, but not the repository URL or remote URL an
 * entry points to. An entry therefore only counts as ours when it matches by package, when its namespace belongs to
 * the owner of our repository, or when its domain namespace covers the host of one of our remotes.
 */
function isTrustedCandidate(candidate: UpstreamCandidate, server: LocalServer): boolean {
  if (candidate.matchedBy.includes("package")) return true
  const namespace = candidate.name.split("/")[0].toLowerCase()
  if (server.repository) {
    const [host, owner] = server.repository.split("/")
    if (HOST_NAMESPACES[host] && namespace === `${HOST_NAMESPACES[host]}.${owner}`) return true
  }
  const domain = namespace.split(".").reverse().join(".")
  if (!domain.includes(".")) return false
  return server.remoteHosts.some((host) => host === domain || host.endsWith(`.${domain}`))
}

/**
 * Picks the upstream entry for one of our servers. A package or remote match outweighs a repository match, because
 * monorepos publish several servers from one repository. Equal best scores count as ambiguous and select nothing.
 */
function selectCandidate(candidates: UpstreamCandidate[], server: LocalServer): UpstreamCandidate | null {
  const trusted = candidates.filter((candidate) => isTrustedCandidate(candidate, server))
  if (trusted.length === 0) return null
  const live = trusted.filter((candidate) => candidate.status !== "deleted")
  const pool = (live.length > 0 ? live : trusted)
    .map((candidate) => ({ candidate, score: candidateScore(candidate, server.identifier) }))
    .sort((a, b) => b.score - a.score)
  if (pool.length > 1 && pool[0].score === pool[1].score) return null
  return pool[0].candidate
}

class UpstreamFetchError extends Error {}

async function fetchUpstreamPage(url: string): Promise<{ records: unknown[]; nextCursor: string | null }> {
  let lastError: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 1000 * attempt))
    try {
      const response = await fetch(url, {
        headers: { "Accept": "application/json", "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
        cache: "no-store",
      })
      if (response.status === 429 || response.status >= 500) {
        lastError = new UpstreamFetchError(`Official registry answered ${response.status}`)
        continue
      }
      if (!response.ok) throw new UpstreamFetchError(`Official registry answered ${response.status}`)
      let text: string
      try {
        text = await readTextWithLimit(response, PAGE_MAX_BYTES)
      } catch (error) {
        if (error instanceof RequestBodyTooLargeError) {
          throw new UpstreamFetchError("Official registry page is too large")
        }
        throw error
      }
      const page = upstreamPageSchema.parse(JSON.parse(text))
      return { records: page.servers, nextCursor: page.metadata?.nextCursor || null }
    } catch (error) {
      if (error instanceof UpstreamFetchError) throw error
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Official registry request failed")
}

function buildPageUrl(cursor: string | null, updatedSince: Date | null): string {
  const url = new URL("/v0.1/servers", OFFICIAL_REGISTRY_BASE_URL)
  url.searchParams.set("version", "latest")
  url.searchParams.set("limit", String(PAGE_LIMIT))
  if (updatedSince) url.searchParams.set("updated_since", updatedSince.toISOString())
  if (cursor) url.searchParams.set("cursor", cursor)
  return url.toString()
}

interface LocalServer {
  id: string
  identifier: string
  repository: string | null
  remoteHosts: string[]
  remoteKey: string | null
  registryName: string | null
  remoteTransport: string | null
}

interface LocalMatchState {
  rowExists: boolean
  officialName: string | null
  candidates: Map<string, UpstreamCandidate>
  dirty: boolean
}

export type SyncStats = {
  pages: number
  records: number
  skipped: number
  matchedRecords: number
}

export interface SyncResult {
  status: "completed" | "partial" | "locked"
  mode?: SyncMode
  runStartedAt?: string
  stats?: SyncStats
  matchedServers?: number
  ambiguousServers?: number
  deprecatedServers?: number
  deletedServers?: number
  totalServers?: number
  nextCheckpoint?: string
}

const emptyStats = (): SyncStats => ({ pages: 0, records: 0, skipped: 0, matchedRecords: 0 })

function parseStats(value: unknown): SyncStats {
  const parsed = z
    .object({ pages: z.number(), records: z.number(), skipped: z.number(), matchedRecords: z.number() })
    .safeParse(value)
  return parsed.success ? parsed.data : emptyStats()
}

function addToIndex(index: Map<string, Set<string>>, key: string, serverId: string) {
  const ids = index.get(key) ?? new Set<string>()
  ids.add(serverId)
  index.set(key, ids)
}

function toCandidate(
  record: UpstreamRecord,
  matchedBy: MatchKind[],
  remoteTransport: string | undefined,
  runId: string,
): UpstreamCandidate {
  const official = record._meta?.[OFFICIAL_META_KEY]
  return {
    name: record.server.name,
    version: record.server.version,
    status: official?.status ?? "active",
    ...(official?.statusMessage ? { statusMessage: official.statusMessage.slice(0, 1000) } : {}),
    ...(official?.publishedAt ? { publishedAt: official.publishedAt } : {}),
    ...(official?.updatedAt ? { updatedAt: official.updatedAt } : {}),
    matchedBy,
    ...(record.server.repository?.url ? { repositoryUrl: record.server.repository.url } : {}),
    ...(record.server.repository?.subfolder ? { subfolder: record.server.repository.subfolder } : {}),
    ...(remoteTransport ? { remoteTransport } : {}),
    seenInRun: runId,
  }
}

function parseDate(value: string | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

async function acquireLock(budgetMs: number): Promise<boolean> {
  const now = new Date()
  await prisma.registrySyncState.upsert({
    where: { id: OFFICIAL_REGISTRY_SYNC_ID },
    create: { id: OFFICIAL_REGISTRY_SYNC_ID },
    update: {},
  })
  const { count } = await prisma.registrySyncState.updateMany({
    where: { id: OFFICIAL_REGISTRY_SYNC_ID, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] },
    data: { lockedUntil: new Date(now.getTime() + budgetMs + LOCK_GRACE_MS) },
  })
  return count === 1
}

async function chooseMode(requested: SyncMode | "auto", lastFullSyncAt: Date | null, checkpoint: Date | null) {
  if (requested === "full" || !lastFullSyncAt || !checkpoint) return "full" as const
  if (requested === "incremental") return "incremental" as const
  if (Date.now() - lastFullSyncAt.getTime() > FULL_SYNC_INTERVAL_MS) return "full" as const
  const changedSince = await prisma.mcpServer.count({
    where: { OR: [{ createdAt: { gt: lastFullSyncAt } }, { contentUpdatedAt: { gt: lastFullSyncAt } }] },
  })
  return changedSince > 0 ? ("full" as const) : ("incremental" as const)
}

/**
 * Copies match data from the official MCP Registry. A run reads the upstream list page by page until the time budget
 * is used up and saves the cursor, so the next call continues where this one stopped. The first run and any run after
 * our own servers changed read the full list; later runs read only entries updated since the last checkpoint.
 */
export async function runOfficialRegistrySync({
  mode: requestedMode = "auto",
  budgetMs,
}: {
  mode?: SyncMode | "auto"
  budgetMs: number
}): Promise<SyncResult> {
  const deadline = Date.now() + budgetMs
  if (!(await acquireLock(budgetMs))) return { status: "locked" }

  try {
    let state = await prisma.registrySyncState.findUniqueOrThrow({ where: { id: OFFICIAL_REGISTRY_SYNC_ID } })
    const restartAsFull = requestedMode === "full" && state.mode !== "full"
    if (!state.mode || !state.runStartedAt || restartAsFull) {
      const mode = await chooseMode(requestedMode, state.lastFullSyncAt, state.checkpoint)
      state = await prisma.registrySyncState.update({
        where: { id: OFFICIAL_REGISTRY_SYNC_ID },
        data: { mode, cursor: null, runStartedAt: new Date(), stats: emptyStats() },
      })
    }

    const mode: SyncMode = state.mode === "incremental" ? "incremental" : "full"
    const runStartedAt = state.runStartedAt ?? new Date()
    const runId = runStartedAt.toISOString()
    const updatedSince = mode === "incremental" ? state.checkpoint : null
    const stats = parseStats(state.stats)

    const servers = await prisma.mcpServer.findMany({
      select: {
        id: true,
        identifier: true,
        codeRepository: true,
        url: true,
        installationConfig: true,
        registryName: true,
        remoteTransport: true,
        upstream: { select: { officialName: true, candidates: true } },
      },
      orderBy: { createdAt: "asc" },
    })

    const localServers = new Map<string, LocalServer>()
    const matchStates = new Map<string, LocalMatchState>()
    const repositoryIndex = new Map<string, Set<string>>()
    const remoteIndex = new Map<string, Set<string>>()
    const packageIndex = new Map<string, Set<string>>()
    const serversByCandidateName = new Map<string, Set<string>>()

    for (const server of servers) {
      const keys = extractServerMatchKeys(server)
      localServers.set(server.id, {
        id: server.id,
        identifier: server.identifier,
        repository: keys.repository,
        remoteHosts: keys.remotes.map((key) => key.split("/")[0].replace(/:\d+$/, "")),
        remoteKey: normalizeRemoteUrl(server.url),
        registryName: server.registryName,
        remoteTransport: server.remoteTransport,
      })
      if (keys.repository) addToIndex(repositoryIndex, keys.repository, server.id)
      keys.remotes.forEach((key) => addToIndex(remoteIndex, key, server.id))
      keys.packages.forEach((key) => addToIndex(packageIndex, key, server.id))

      const candidates = parseStoredCandidates(server.upstream?.candidates)
      matchStates.set(server.id, {
        rowExists: server.upstream !== null,
        officialName: server.upstream?.officialName ?? null,
        candidates: new Map(candidates.map((candidate) => [candidate.name, candidate])),
        dirty: false,
      })
      candidates.forEach((candidate) => addToIndex(serversByCandidateName, candidate.name, server.id))
    }

    const usedNames = new Map<string, string>()
    for (const server of localServers.values()) {
      if (server.registryName) usedNames.set(server.registryName.toLowerCase(), server.id)
    }

    let changed = false

    const persist = async (serverId: string) => {
      const match = matchStates.get(serverId)
      const server = localServers.get(serverId)
      if (!match || !server || !match.dirty) return
      match.dirty = false

      const candidates = [...match.candidates.values()].sort((a, b) => compareStrings(a.name, b.name))
      let selected = selectCandidate(candidates, server)
      const holder = selected ? usedNames.get(selected.name.toLowerCase()) : undefined
      if (selected && holder && holder !== serverId) {
        logger.warn("Official registry name already belongs to another server", {
          identifier: server.identifier,
          registryName: selected.name,
        })
        selected = null
      }
      let registryName = selected && selected.status !== "deleted" ? selected.name : null
      const remoteTransport =
        selected?.remoteTransport && selected.matchedBy.includes("remote") ? selected.remoteTransport : null

      if (server.registryName !== registryName || server.remoteTransport !== remoteTransport) {
        if (server.registryName) usedNames.delete(server.registryName.toLowerCase())
        try {
          await prisma.mcpServer.update({ where: { id: serverId }, data: { registryName, remoteTransport } })
        } catch (error) {
          if (!isUniqueConstraintError(error)) throw error
          logger.warn("Official registry name is already taken", { identifier: server.identifier, registryName })
          selected = null
          registryName = null
          await prisma.mcpServer.update({ where: { id: serverId }, data: { registryName, remoteTransport } })
        }
        server.registryName = registryName
        server.remoteTransport = remoteTransport
        if (registryName) usedNames.set(registryName.toLowerCase(), serverId)
        changed = true
      }

      const officialName = selected?.name ?? null
      if (candidates.length === 0) {
        if (match.rowExists) {
          await prisma.mcpServerUpstream.delete({ where: { mcpServerId: serverId } })
          match.rowExists = false
          changed = true
        }
        return
      }

      const data = {
        officialName,
        version: selected?.version ?? null,
        status: selected?.status ?? null,
        statusMessage: selected?.statusMessage ?? null,
        publishedAt: parseDate(selected?.publishedAt),
        upstreamUpdatedAt: parseDate(selected?.updatedAt),
        matchedBy: selected?.matchedBy ?? [],
        candidates,
        lastSeenAt: new Date(),
        ...(officialName !== match.officialName || !match.rowExists ? { matchedAt: new Date() } : {}),
      }
      await prisma.mcpServerUpstream.upsert({
        where: { mcpServerId: serverId },
        create: { mcpServerId: serverId, ...data },
        update: data,
      })
      match.rowExists = true
      match.officialName = officialName
      changed = true
    }

    const processRecord = (raw: unknown) => {
      const parsed = upstreamRecordSchema.safeParse(raw)
      if (!parsed.success || parsed.data._meta?.[OFFICIAL_META_KEY]?.isLatest === false) {
        stats.skipped++
        return
      }
      const record = parsed.data
      const keys = extractUpstreamKeys(record)
      const matches = new Map<string, Set<MatchKind>>()
      const add = (ids: Set<string> | undefined, kind: MatchKind) => {
        ids?.forEach((id) => matches.set(id, (matches.get(id) ?? new Set<MatchKind>()).add(kind)))
      }
      if (keys.repository) add(repositoryIndex.get(keys.repository), "repository")
      keys.remotes.forEach((_type, key) => add(remoteIndex.get(key), "remote"))
      keys.packages.forEach((key) => add(packageIndex.get(key), "package"))

      for (const serverId of serversByCandidateName.get(record.server.name) ?? []) {
        if (matches.has(serverId)) continue
        const match = matchStates.get(serverId)
        if (match?.candidates.delete(record.server.name)) match.dirty = true
      }

      if (matches.size > 0) stats.matchedRecords++
      for (const [serverId, kinds] of matches) {
        const server = localServers.get(serverId)
        const match = matchStates.get(serverId)
        if (!server || !match) continue
        const remoteTransport = server.remoteKey ? keys.remotes.get(server.remoteKey) : undefined
        const order: MatchKind[] = ["repository", "remote", "package"]
        const candidate = toCandidate(
          record,
          order.filter((kind) => kinds.has(kind)),
          remoteTransport,
          runId,
        )
        match.candidates.set(candidate.name, candidate)
        match.dirty = true
        addToIndex(serversByCandidateName, candidate.name, serverId)
      }
    }

    let cursor = state.cursor
    let finished = false
    while (Date.now() < deadline) {
      const page = await fetchUpstreamPage(buildPageUrl(cursor, updatedSince))
      stats.pages++
      stats.records += page.records.length
      page.records.forEach(processRecord)
      for (const serverId of matchStates.keys()) await persist(serverId)

      cursor = page.nextCursor
      finished = cursor === null || page.records.length === 0
      await prisma.registrySyncState.update({
        where: { id: OFFICIAL_REGISTRY_SYNC_ID },
        data: { cursor, stats, lockedUntil: new Date(Math.max(Date.now(), deadline) + LOCK_GRACE_MS) },
      })
      if (finished) break
    }

    if (!finished) {
      if (changed) revalidateRegistry()
      return { status: "partial", mode, runStartedAt: runId, stats }
    }

    if (mode === "full") {
      for (const match of matchStates.values()) {
        for (const [name, candidate] of match.candidates) {
          if (candidate.seenInRun !== runId) {
            match.candidates.delete(name)
            match.dirty = true
          }
        }
      }
      for (const serverId of matchStates.keys()) await persist(serverId)
    }

    const nextCheckpoint = new Date(runStartedAt.getTime() - CHECKPOINT_OVERLAP_MS)
    await prisma.registrySyncState.update({
      where: { id: OFFICIAL_REGISTRY_SYNC_ID },
      data: {
        mode: null,
        cursor: null,
        runStartedAt: null,
        checkpoint: nextCheckpoint,
        lastSuccessAt: new Date(),
        lastError: null,
        stats,
        ...(mode === "full" ? { lastFullSyncAt: runStartedAt } : {}),
      },
    })

    if (changed || mode === "full") revalidateRegistry()

    const summary = await prisma.mcpServerUpstream.groupBy({ by: ["status"], _count: { _all: true } })
    const ambiguousServers = await prisma.mcpServerUpstream.count({ where: { officialName: null } })
    const countFor = (status: string) => summary.find((row) => row.status === status)?._count._all ?? 0

    return {
      status: "completed",
      mode,
      runStartedAt: runId,
      stats,
      matchedServers: await prisma.mcpServerUpstream.count({ where: { officialName: { not: null } } }),
      ambiguousServers,
      deprecatedServers: countFor("deprecated"),
      deletedServers: countFor("deleted"),
      totalServers: servers.length,
      nextCheckpoint: nextCheckpoint.toISOString(),
    }
  } catch (error) {
    await prisma.registrySyncState
      .update({
        where: { id: OFFICIAL_REGISTRY_SYNC_ID },
        data: { lastError: error instanceof Error ? error.message.slice(0, 1000) : "Unknown error" },
      })
      .catch(() => undefined)
    throw error
  } finally {
    await prisma.registrySyncState
      .update({ where: { id: OFFICIAL_REGISTRY_SYNC_ID }, data: { lockedUntil: null } })
      .catch(() => undefined)
  }
}

export function toUpstreamSummary(
  upstream: {
    officialName: string | null
    version: string | null
    status: string | null
    statusMessage: string | null
    publishedAt: Date | null
    upstreamUpdatedAt: Date | null
  } | null,
): UpstreamSummary | null {
  if (!upstream?.officialName) return null
  return {
    name: upstream.officialName,
    version: upstream.version,
    status: upstream.status,
    statusMessage: upstream.statusMessage,
    publishedAt: upstream.publishedAt?.toISOString() ?? null,
    updatedAt: upstream.upstreamUpdatedAt?.toISOString() ?? null,
    url: officialServerUrl(upstream.officialName),
  }
}

export const upstreamSummarySelect = {
  officialName: true,
  version: true,
  status: true,
  statusMessage: true,
  publishedAt: true,
  upstreamUpdatedAt: true,
  matchedAt: true,
} satisfies Prisma.McpServerUpstreamSelect

export async function getUpstreamSummary(identifier: string): Promise<UpstreamSummary | null> {
  "use cache"
  cacheLife("hours")
  cacheTag(CACHE_TAGS.registryServer)

  const upstream = await prisma.mcpServerUpstream.findFirst({
    where: { mcpServer: { identifier } },
    select: upstreamSummarySelect,
  })
  return toUpstreamSummary(upstream)
}

export async function hasCompletedFullSync(): Promise<boolean> {
  const state = await prisma.registrySyncState.findUnique({
    where: { id: OFFICIAL_REGISTRY_SYNC_ID },
    select: { lastFullSyncAt: true },
  })
  return state?.lastFullSyncAt != null
}
