import { z } from "zod"

export const LAST_CHECKED = "December 2026"

const stringRecordSchema = z.record(z.string(), z.string())

const installationConfigSchema = z.object({
  type: z.string().optional(),
  command: z.string().trim().min(1).optional(),
  args: z.array(z.string()).optional(),
  env: stringRecordSchema.optional(),
  url: z.url().optional(),
  headers: stringRecordSchema.optional(),
})

export interface StdioServerConfig {
  transport: "stdio"
  command: string
  args: string[]
  env: Record<string, string>
}

export interface RemoteServerConfig {
  transport: "http" | "sse"
  url: string
  headers: Record<string, string>
}

export type ServerConfig = StdioServerConfig | RemoteServerConfig

type JsonObject = Record<string, unknown>

export function parseInstallationConfig(value: unknown): ServerConfig | null {
  const parsed = installationConfigSchema.safeParse(value)
  if (!parsed.success) return null
  const { type, command, args, env, url, headers } = parsed.data
  if (url) {
    return { transport: type === "sse" ? "sse" : "http", url, headers: headers ?? {} }
  }
  if (command) {
    return { transport: "stdio", command, args: args ?? [], env: env ?? {} }
  }
  return null
}

export function getServerKey(identifier: string): string {
  return identifier.split("/").pop() || "server"
}

export function shellQuote(value: string): string {
  if (/^[A-Za-z0-9_@%+=:,./-]+$/.test(value)) return value
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function hasEntries(record: Record<string, string>): boolean {
  return Object.keys(record).length > 0
}

function shellCommandLine(config: StdioServerConfig): string {
  return [config.command, ...config.args].map(shellQuote).join(" ")
}

function repeatFlag(flag: string, values: string[]): string[] {
  return values.flatMap((value) => [flag, shellQuote(value)])
}

function envPairs(env: Record<string, string>): string[] {
  return Object.entries(env).map(([key, value]) => `${key}=${value}`)
}

function headerPairs(headers: Record<string, string>): string[] {
  return Object.entries(headers).map(([key, value]) => `${key}: ${value}`)
}

function withOptional(base: JsonObject, key: string, record: Record<string, string>): JsonObject {
  return hasEntries(record) ? { ...base, [key]: record } : base
}

function stdioServer(config: StdioServerConfig, base: JsonObject = {}): JsonObject {
  return withOptional({ ...base, command: config.command, args: config.args }, "env", config.env)
}

function urlServer(config: ServerConfig): JsonObject {
  return config.transport === "stdio"
    ? stdioServer(config)
    : withOptional({ url: config.url }, "headers", config.headers)
}

function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export function claudeCodeCommand(name: string, config: ServerConfig): string {
  const parts = ["claude", "mcp", "add", "--scope", "user"]
  if (config.transport === "stdio") {
    parts.push(...repeatFlag("--env", envPairs(config.env)), "--transport", "stdio", shellQuote(name), "--")
    return `${parts.join(" ")} ${shellCommandLine(config)}`
  }
  parts.push("--transport", config.transport, ...repeatFlag("--header", headerPairs(config.headers)))
  return [...parts, shellQuote(name), shellQuote(config.url)].join(" ")
}

export function claudeDesktopConfig(name: string, config: StdioServerConfig): JsonObject {
  return {
    mcpServers: { [name]: stdioServer(config) },
  }
}

export function codexCommand(name: string, config: ServerConfig): string | null {
  if (config.transport === "sse") return null
  if (config.transport === "stdio") {
    const parts = ["codex", "mcp", "add", shellQuote(name), ...repeatFlag("--env", envPairs(config.env)), "--"]
    return `${parts.join(" ")} ${shellCommandLine(config)}`
  }
  return ["codex", "mcp", "add", shellQuote(name), "--url", shellQuote(config.url)].join(" ")
}

function tomlKey(key: string): string {
  return /^[A-Za-z0-9_-]+$/.test(key) ? key : JSON.stringify(key)
}

function tomlTable(header: string, record: Record<string, string>): string[] {
  if (!hasEntries(record)) return []
  return [
    "",
    `[${header}]`,
    ...Object.entries(record).map(([key, value]) => `${tomlKey(key)} = ${JSON.stringify(value)}`),
  ]
}

export function codexToml(name: string, config: ServerConfig): string {
  const table = `mcp_servers.${tomlKey(name)}`
  if (config.transport === "stdio") {
    return [
      `[${table}]`,
      `command = ${JSON.stringify(config.command)}`,
      `args = [${config.args.map((arg) => JSON.stringify(arg)).join(", ")}]`,
      ...tomlTable(`${table}.env`, config.env),
    ].join("\n")
  }
  return [
    `[${table}]`,
    `url = ${JSON.stringify(config.url)}`,
    ...tomlTable(`${table}.http_headers`, config.headers),
  ].join("\n")
}

export function grokBuildServer(config: ServerConfig): JsonObject {
  return config.transport === "stdio" ? stdioServer(config, { type: "stdio" }) : urlServer(config)
}

export function grokBuildInstallLink(name: string, config: ServerConfig): string {
  const encoded = toBase64(JSON.stringify(grokBuildServer(config)))
  return `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(name)}&config=${encodeURIComponent(encoded)}`
}

function vscodeServer(config: ServerConfig): JsonObject {
  if (config.transport === "stdio") return stdioServer(config, { type: "stdio" })
  return withOptional({ type: config.transport, url: config.url }, "headers", config.headers)
}

export function vscodeInstallLink(name: string, config: ServerConfig, insiders = false): string {
  const host = insiders ? "https://insiders.vscode.dev" : "https://vscode.dev"
  const query = `name=${encodeURIComponent(name)}&config=${encodeURIComponent(JSON.stringify(vscodeServer(config)))}`
  return `${host}/redirect/mcp/install?${query}${insiders ? "&quality=insiders" : ""}`
}

export function copilotConfig(name: string, config: ServerConfig): JsonObject {
  return { mcpServers: { [name]: { ...vscodeServer(config), tools: ["*"] } } }
}

export function copilotCliCommand(name: string, config: ServerConfig): string {
  if (config.transport === "stdio") {
    const parts = ["copilot", "mcp", "add", ...repeatFlag("--env", envPairs(config.env)), shellQuote(name), "--"]
    return `${parts.join(" ")} ${shellCommandLine(config)}`
  }
  return [
    "copilot",
    "mcp",
    "add",
    "--transport",
    config.transport,
    ...repeatFlag("--header", headerPairs(config.headers)),
    shellQuote(name),
    shellQuote(config.url),
  ].join(" ")
}

export function antigravityCommand(name: string, config: ServerConfig): string | null {
  if (config.transport === "sse") return null
  if (config.transport === "stdio") {
    const parts = ["agy", "mcp", "add", ...repeatFlag("-e", envPairs(config.env)), shellQuote(name), "--"]
    return `${parts.join(" ")} ${shellCommandLine(config)}`
  }
  return [
    "agy",
    "mcp",
    "add",
    "--type",
    "http",
    ...repeatFlag("-H", headerPairs(config.headers)),
    shellQuote(name),
    shellQuote(config.url),
  ].join(" ")
}

export function antigravityConfig(name: string, config: ServerConfig): JsonObject | null {
  if (config.transport === "sse") return null
  const server =
    config.transport === "stdio"
      ? stdioServer(config)
      : withOptional({ serverUrl: config.url }, "headers", config.headers)
  return { mcpServers: { [name]: server } }
}

export function geminiCliConfig(name: string, config: ServerConfig): JsonObject {
  const server =
    config.transport === "stdio"
      ? stdioServer(config)
      : withOptional(
          config.transport === "sse" ? { url: config.url } : { httpUrl: config.url },
          "headers",
          config.headers,
        )
  return { mcpServers: { [name]: server } }
}

export function devinConfig(name: string, config: ServerConfig): JsonObject {
  const server =
    config.transport === "stdio"
      ? stdioServer(config)
      : withOptional({ url: config.url, transport: config.transport }, "headers", config.headers)
  return { mcpServers: { [name]: server } }
}

export function devinCommand(name: string, config: ServerConfig): string | null {
  if (config.transport === "stdio") {
    if (hasEntries(config.env)) return null
    return `devin mcp add -s user ${shellQuote(name)} -- ${shellCommandLine(config)}`
  }
  if (config.transport === "sse" || hasEntries(config.headers)) return null
  return ["devin", "mcp", "add", "-s", "user", shellQuote(name), shellQuote(config.url)].join(" ")
}

export function zedConfig(name: string, config: ServerConfig): JsonObject {
  return { context_servers: { [name]: urlServer(config) } }
}

export function lmStudioConfig(name: string, config: ServerConfig): JsonObject {
  return { mcpServers: { [name]: urlServer(config) } }
}

export function lmStudioInstallLink(name: string, config: ServerConfig): string {
  const encoded = toBase64(JSON.stringify(urlServer(config)))
  return `lmstudio://add_mcp?name=${encodeURIComponent(name)}&config=${encodeURIComponent(encoded)}`
}
