import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  antigravityCommand,
  antigravityConfig,
  claudeCodeCommand,
  codexCommand,
  codexToml,
  copilotCliCommand,
  devinCommand,
  geminiCliConfig,
  grokBuildInstallLink,
  lmStudioInstallLink,
  parseInstallationConfig,
  shellQuote,
  vscodeInstallLink,
  zedConfig,
  type ServerConfig,
} from "./client-configs"

const stdio: ServerConfig = {
  transport: "stdio",
  command: "npx",
  args: ["-y", "@scope/server"],
  env: { API_KEY: "<YOUR_KEY>" },
}
const remote: ServerConfig = { transport: "http", url: "https://example.org/mcp", headers: {} }

function decodeBase64Param(link: string): unknown {
  const config = new URL(link).searchParams.get("config")
  assert.ok(config)
  return JSON.parse(Buffer.from(config, "base64").toString("utf8"))
}

void describe("parseInstallationConfig", () => {
  void it("reads stdio and remote configs", () => {
    assert.deepEqual(parseInstallationConfig({ command: "uvx", args: ["pkg"] }), {
      transport: "stdio",
      command: "uvx",
      args: ["pkg"],
      env: {},
    })
    assert.deepEqual(parseInstallationConfig({ url: "https://example.org/mcp" }), remote)
    assert.equal(parseInstallationConfig({ type: "sse", url: "https://example.org/sse" })?.transport, "sse")
  })

  void it("rejects empty or malformed configs", () => {
    assert.equal(parseInstallationConfig(null), null)
    assert.equal(parseInstallationConfig({}), null)
    assert.equal(parseInstallationConfig({ url: "not a url" }), null)
    assert.equal(parseInstallationConfig({ command: "npx", args: "pkg" }), null)
  })
})

void describe("shell commands", () => {
  void it("quotes values the shell would interpret", () => {
    assert.equal(shellQuote("@scope/server"), "@scope/server")
    assert.equal(shellQuote("<YOUR_KEY>"), "'<YOUR_KEY>'")
    assert.equal(shellQuote("it's"), "'it'\\''s'")
  })

  void it("builds Claude Code commands in the documented order", () => {
    assert.equal(
      claudeCodeCommand("srv", stdio),
      "claude mcp add --scope user --env 'API_KEY=<YOUR_KEY>' --transport stdio srv -- npx -y @scope/server",
    )
    assert.equal(
      claudeCodeCommand("srv", remote),
      "claude mcp add --scope user --transport http srv https://example.org/mcp",
    )
  })

  void it("builds Codex, Copilot CLI, Antigravity and Devin commands", () => {
    assert.equal(codexCommand("srv", remote), "codex mcp add srv --url https://example.org/mcp")
    assert.equal(codexCommand("srv", stdio), "codex mcp add srv --env 'API_KEY=<YOUR_KEY>' -- npx -y @scope/server")
    assert.equal(copilotCliCommand("srv", remote), "copilot mcp add --transport http srv https://example.org/mcp")
    assert.equal(antigravityCommand("srv", remote), "agy mcp add --type http srv https://example.org/mcp")
    assert.equal(antigravityCommand("srv", stdio), "agy mcp add -e 'API_KEY=<YOUR_KEY>' srv -- npx -y @scope/server")
    assert.equal(devinCommand("srv", stdio), null)
    assert.equal(devinCommand("srv", remote), "devin mcp add -s user srv https://example.org/mcp")
  })
})

void describe("config files", () => {
  void it("uses each client's field names for remote servers", () => {
    assert.deepEqual(antigravityConfig("srv", remote), {
      mcpServers: { srv: { serverUrl: "https://example.org/mcp" } },
    })
    assert.deepEqual(geminiCliConfig("srv", remote), { mcpServers: { srv: { httpUrl: "https://example.org/mcp" } } })
    assert.deepEqual(zedConfig("srv", remote), { context_servers: { srv: { url: "https://example.org/mcp" } } })
  })

  void it("writes Codex TOML with an env table", () => {
    assert.equal(
      codexToml("my.server", stdio),
      '[mcp_servers."my.server"]\ncommand = "npx"\nargs = ["-y", "@scope/server"]\n\n[mcp_servers."my.server".env]\nAPI_KEY = "<YOUR_KEY>"',
    )
  })
})

void describe("install links", () => {
  void it("encodes the Grok Build (Cursor) deeplink as base64 JSON", () => {
    const link = grokBuildInstallLink("srv", stdio)
    assert.ok(link.startsWith("cursor://anysphere.cursor-deeplink/mcp/install?name=srv&config="))
    assert.deepEqual(decodeBase64Param(link), {
      type: "stdio",
      command: "npx",
      args: ["-y", "@scope/server"],
      env: { API_KEY: "<YOUR_KEY>" },
    })
  })

  void it("encodes the LM Studio deeplink without a name key", () => {
    assert.deepEqual(decodeBase64Param(lmStudioInstallLink("srv", remote)), { url: "https://example.org/mcp" })
  })

  void it("builds VS Code redirect links with URL-encoded JSON", () => {
    const stable = new URL(vscodeInstallLink("srv", remote))
    assert.equal(stable.origin, "https://vscode.dev")
    assert.equal(stable.searchParams.get("name"), "srv")
    assert.deepEqual(JSON.parse(stable.searchParams.get("config") ?? ""), {
      type: "http",
      url: "https://example.org/mcp",
    })
    const insiders = new URL(vscodeInstallLink("srv", remote, true))
    assert.equal(insiders.origin, "https://insiders.vscode.dev")
    assert.equal(insiders.searchParams.get("quality"), "insiders")
  })
})
