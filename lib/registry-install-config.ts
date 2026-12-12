import { z } from "zod"

export const OFFICIAL_REGISTRY_BASE_URL = "https://registry.modelcontextprotocol.io"

const REMOTE_URL_PATTERN = /^https?:\/\/[^\s]+$/

export const NPM_SPEC_PATTERN = /^((?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*)(?:@([^\s/]+))?$/i
export const PYPI_SPEC_PATTERN = /^([A-Za-z0-9][A-Za-z0-9._-]*)(\[[^\]]*\])?(?:\s*(==|>=|<=|~=|@)\s*(\S+))?$/
export const UVX_VALUE_OPTIONS = new Set([
  "--from",
  "--python",
  "-p",
  "--with",
  "--with-editable",
  "--with-requirements",
  "--index",
  "--index-url",
  "--extra-index-url",
  "--default-index",
])

const installationConfigSchema = z.looseObject({
  command: z.string().optional(),
  args: z.array(z.string()).optional(),
  env: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  url: z.string().optional(),
})

export type InstallationConfig = z.infer<typeof installationConfigSchema>

export function parseInstallationConfig(value: unknown): InstallationConfig | null {
  const result = installationConfigSchema.safeParse(value)
  return result.success ? result.data : null
}

export function withoutNpxYes(args: string[]): string[] {
  return args.filter((arg) => arg !== "-y" && arg !== "--yes")
}

export function officialServerUrl(name: string): string {
  return `${OFFICIAL_REGISTRY_BASE_URL}/v0.1/servers/${encodeURIComponent(name)}/versions/latest`
}

export interface RegistryRemote {
  type: "streamable-http" | "sse"
  url: string
}

function toRemoteTransport(url: string): RegistryRemote | null {
  const trimmed = url.trim()
  if (!REMOTE_URL_PATTERN.test(trimmed)) return null
  const type = /\/sse\/?$/.test(trimmed) ? "sse" : "streamable-http"
  return { type, url: trimmed }
}

export function deriveRemotes(serverUrl: string | null | undefined, installationConfig: unknown): RegistryRemote[] {
  const config = parseInstallationConfig(installationConfig)
  const candidates: string[] = []
  if (serverUrl) candidates.push(serverUrl)
  if (config?.url) candidates.push(config.url)
  if (config?.command === "npx" && config.args) {
    const rest = withoutNpxYes(config.args)
    if (rest[0] === "mcp-remote" && rest[1] && rest.length === 2) candidates.push(rest[1])
  }

  const remotes: RegistryRemote[] = []
  const seen = new Set<string>()
  for (const candidate of candidates) {
    const remote = toRemoteTransport(candidate)
    if (!remote) continue
    const key = remote.url.replace(/\/+$/, "").toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    remotes.push(remote)
  }
  return remotes
}
