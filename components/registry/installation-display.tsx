import CodeBlock from "@/components/code-block"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"
import { ArrowUpRight, Info, ShieldAlert } from "lucide-react"
import Link from "next/link"
import { type ReactNode } from "react"
import {
  antigravityCommand,
  antigravityConfig,
  claudeCodeCommand,
  claudeDesktopConfig,
  codexCommand,
  codexToml,
  copilotCliCommand,
  copilotConfig,
  devinCommand,
  devinConfig,
  geminiCliConfig,
  getServerKey,
  grokBuildInstallLink,
  grokBuildServer,
  LAST_CHECKED,
  lmStudioConfig,
  lmStudioInstallLink,
  parseInstallationConfig,
  vscodeInstallLink,
  zedConfig,
  type ServerConfig,
} from "./client-configs"
import { ScrollableTabsList } from "./scrollable-tabs-list"

interface StepProps {
  number?: number
  title: string
  highlight?: boolean
  children: ReactNode
}

function Step({ number, title, highlight = false, children }: StepProps) {
  return (
    <section
      className={cn(
        "min-w-0 space-y-3 rounded-lg border p-4",
        highlight ? "border-primary/30 bg-primary/5" : "bg-muted/40",
      )}
    >
      <h3 className="flex items-center gap-2.5 text-sm font-semibold">
        {number !== undefined && (
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums",
              highlight ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
            )}
            aria-hidden
          >
            {number}
          </span>
        )}
        {number !== undefined && <span className="sr-only">Step {number}:</span>}
        {title}
      </h3>
      {children}
    </section>
  )
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <p className="text-muted-foreground flex items-start gap-2 text-sm">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

function InlineCode({ children }: { children: ReactNode }) {
  return <code className="bg-background rounded border px-1.5 py-0.5 font-mono text-xs break-all">{children}</code>
}

function Text({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground text-sm">{children}</p>
}

function Steps({ children }: { children: ReactNode }) {
  return <ol className="text-muted-foreground ml-5 list-decimal space-y-1.5 text-sm">{children}</ol>
}

function Command({ value }: { value: string }) {
  return <CodeBlock value={value} language="bash" showCopyButton={true} />
}

function JsonBlock({ value }: { value: unknown }) {
  return <CodeBlock value={JSON.stringify(value, null, 2)} language="json" showCopyButton={true} />
}

function InstallButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild size="sm">
      <a href={href}>
        <ArrowUpRight aria-hidden />
        {children}
      </a>
    </Button>
  )
}

interface DocLink {
  href: string
  label: string
}

function DocLinks({ links }: { links: DocLink[] }) {
  return (
    <ul className="flex flex-col gap-2 pt-1 text-sm sm:flex-row sm:flex-wrap sm:gap-x-5">
      {links.map((link) => {
        const isExternal = link.href.startsWith("http")
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="text-primary inline-flex items-center gap-1 underline-offset-4 hover:underline"
            >
              {link.label}
              {isExternal && <ArrowUpRight className="size-3.5" aria-hidden />}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

function ClientSources({ links }: { links: DocLink[] }) {
  return (
    <div className="space-y-1">
      <p className="text-muted-foreground text-xs">Last checked: {LAST_CHECKED}</p>
      <DocLinks links={links} />
    </div>
  )
}

function Unsupported({ client }: { client: string }) {
  return (
    <Text>
      {client} cannot connect to servers that only offer the older SSE transport. Ask the server&apos;s maintainers
      whether a Streamable HTTP endpoint is available.
    </Text>
  )
}

interface ClientTabProps {
  name: string
  config: ServerConfig
}

function ClaudeTab({ name, config }: ClientTabProps) {
  if (config.transport !== "stdio") {
    return (
      <>
        <Hint>
          Claude adds remote servers as custom connectors. This works in the Claude desktop app and on claude.ai. Claude
          connects to the server from Anthropic&apos;s cloud, so the server must be reachable from the public internet.
        </Hint>
        <Step number={1} title="Copy the server URL">
          <CodeBlock value={config.url} language="text" showCopyButton={true} />
        </Step>
        <Step number={2} title="Add a custom connector">
          <Steps>
            <li>
              Open <strong className="text-foreground">Customize → Connectors</strong>.
            </li>
            <li>
              Click <strong className="text-foreground">+ Add</strong>, then{" "}
              <strong className="text-foreground">Add custom connector</strong>.
            </li>
            <li>Paste the URL, follow the sign-in steps and click Add.</li>
          </Steps>
          <Text>
            The free plan allows one custom connector. On Team and Enterprise plans, an owner adds the connector under{" "}
            <strong className="text-foreground">Organization settings → Connectors</strong>, and members then click
            Connect.
          </Text>
        </Step>
        <ClientSources
          links={[
            {
              href: "https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp",
              label: "Claude custom connectors",
            },
          ]}
        />
      </>
    )
  }

  return (
    <>
      <Hint>
        Claude Desktop starts local servers from its configuration file. The server runs on your computer with your user
        permissions.
      </Hint>
      <Step number={1} title="Open the configuration file">
        <Text>
          In your system&apos;s menu bar, open the Claude menu and choose{" "}
          <strong className="text-foreground">Settings…</strong>. Then open the{" "}
          <strong className="text-foreground">Developer</strong> tab and click{" "}
          <strong className="text-foreground">Edit Config</strong>. The file is stored here:
        </Text>
        <ul className="text-muted-foreground ml-5 list-disc space-y-1.5 text-sm">
          <li>
            macOS: <InlineCode>~/Library/Application Support/Claude/claude_desktop_config.json</InlineCode>
          </li>
          <li>
            Windows: <InlineCode>%APPDATA%\Claude\claude_desktop_config.json</InlineCode>
          </li>
          <li>
            Linux: <InlineCode>~/.config/Claude/claude_desktop_config.json</InlineCode>
          </li>
        </ul>
      </Step>
      <Step number={2} title="Add the server">
        <Text>
          If the file already has an <InlineCode>mcpServers</InlineCode> section, add the server inside it.
        </Text>
        <JsonBlock value={claudeDesktopConfig(name, config)} />
      </Step>
      <Step number={3} title="Restart Claude Desktop">
        <Text>
          Quit Claude Desktop completely and open it again. The server then shows up under Connectors in the + menu of
          the message box.
        </Text>
      </Step>
      <ClientSources
        links={[
          {
            href: "https://modelcontextprotocol.io/docs/develop/connect-local-servers",
            label: "Connect local servers to Claude Desktop",
          },
        ]}
      />
    </>
  )
}

function ClaudeCodeTab({ name, config }: ClientTabProps) {
  return (
    <>
      <Hint>This command adds the server to Claude Code for all your projects.</Hint>
      <Step number={1} title="Install Claude Code">
        <Command value="curl -fsSL https://claude.ai/install.sh | bash" />
        <Text>
          On Windows, run <InlineCode>irm https://claude.ai/install.ps1 | iex</InlineCode> in PowerShell instead.
        </Text>
      </Step>
      <Step number={2} title="Add the MCP server">
        <Command value={claudeCodeCommand(name, config)} />
      </Step>
      <Step number={3} title="After installation">
        <Steps>
          <li>
            Check that the server is listed: <InlineCode>claude mcp list</InlineCode>
          </li>
          <li>
            If the server needs a login, type <InlineCode>/mcp</InlineCode> inside Claude Code.
          </li>
        </Steps>
      </Step>
      <Step title="Scope options">
        <dl className="space-y-2 text-sm">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
            <dt className="shrink-0 sm:w-32">
              <InlineCode>--scope user</InlineCode>
            </dt>
            <dd className="text-muted-foreground">Available to you in all projects (used above)</dd>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
            <dt className="shrink-0 sm:w-32">
              <InlineCode>--scope local</InlineCode>
            </dt>
            <dd className="text-muted-foreground">Available only to you in the current project (the default)</dd>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:gap-3">
            <dt className="shrink-0 sm:w-32">
              <InlineCode>--scope project</InlineCode>
            </dt>
            <dd className="text-muted-foreground">
              Shared with everyone through the project&apos;s <InlineCode>.mcp.json</InlineCode> file
            </dd>
          </div>
        </dl>
      </Step>
      <ClientSources
        links={[
          { href: "https://code.claude.com/docs/en/mcp", label: "Claude Code MCP documentation" },
          { href: "https://code.claude.com/docs/en/setup", label: "Install Claude Code" },
        ]}
      />
    </>
  )
}

function CodexTab({ name, config }: ClientTabProps) {
  const command = codexCommand(name, config)
  const sources = (
    <ClientSources
      links={[
        { href: "https://learn.chatgpt.com/docs/extend/mcp?surface=cli", label: "Codex MCP documentation" },
        { href: "https://learn.chatgpt.com/docs/codex/cli", label: "Install the Codex CLI" },
      ]}
    />
  )
  if (!command) {
    return (
      <>
        <Unsupported client="Codex" />
        {sources}
      </>
    )
  }
  return (
    <>
      <Hint>
        The Codex CLI, the Codex IDE extension and the ChatGPT desktop app share one MCP configuration. A server you add
        here is available in all three.
      </Hint>
      <Step number={1} title="Install the Codex CLI">
        <Command value="npm install -g @openai/codex" />
      </Step>
      <Step number={2} title="Add the MCP server">
        <Command value={command} />
      </Step>
      <Step number={3} title="Or edit the configuration file">
        <Text>
          Add this to <InlineCode>~/.codex/config.toml</InlineCode>:
        </Text>
        <CodeBlock value={codexToml(name, config)} language="toml" showCopyButton={true} />
      </Step>
      <Step number={4} title="After installation">
        <Steps>
          <li>
            Check that the server is listed: <InlineCode>codex mcp list</InlineCode>
          </li>
          {config.transport !== "stdio" && (
            <li>
              If the server needs a login, run <InlineCode>codex mcp login {name}</InlineCode>
            </li>
          )}
          <li>
            In the ChatGPT desktop app, you can manage the server under{" "}
            <strong className="text-foreground">Settings → MCP servers</strong>.
          </li>
        </Steps>
      </Step>
      {sources}
    </>
  )
}

function GrokBuildTab({ name, config }: ClientTabProps) {
  return (
    <>
      <Hint>
        Grok Build is the new name of the Cursor editor since November 2026. Install links and the{" "}
        <InlineCode>.cursor/mcp.json</InlineCode> files keep working.
      </Hint>
      <Step number={1} title="One-click install (recommended)" highlight>
        <Text>The button opens Grok Build and asks you to confirm the server.</Text>
        <InstallButton href={grokBuildInstallLink(name, config)}>Install in Grok Build</InstallButton>
      </Step>
      <Step number={2} title="Manual configuration">
        <Text>
          Add this to <InlineCode>~/.cursor/mcp.json</InlineCode> to use the server in all projects, or to{" "}
          <InlineCode>.cursor/mcp.json</InlineCode> in one project folder. The Grok Build terminal app reads the same
          files.
        </Text>
        <JsonBlock value={{ mcpServers: { [name]: grokBuildServer(config) } }} />
      </Step>
      <ClientSources
        links={[
          { href: "https://docs.grok.com/build/agents-window/mcp", label: "Grok Build MCP documentation" },
          { href: "https://docs.grok.com/build/agents-window/mcp/install-links", label: "About MCP install links" },
        ]}
      />
    </>
  )
}

function VSCodeTab({ name, config }: ClientTabProps) {
  return (
    <>
      <Hint>
        VS Code runs MCP servers through GitHub Copilot. Copilot in VS Code and the Copilot CLI read the same
        configuration file.
      </Hint>
      <Step number={1} title="One-click install (recommended)" highlight>
        <Text>The button opens VS Code, shows the server and asks you to confirm the installation.</Text>
        <div className="flex flex-wrap gap-2">
          <InstallButton href={vscodeInstallLink(name, config)}>Install in VS Code</InstallButton>
          <InstallButton href={vscodeInstallLink(name, config, true)}>Install in VS Code Insiders</InstallButton>
        </div>
      </Step>
      <Step number={2} title="Manual configuration">
        <Text>
          Add this to <InlineCode>~/.copilot/mcp-config.json</InlineCode>. You can also run{" "}
          <strong className="text-foreground">MCP: Add Server</strong> from the Command Palette (
          <kbd className="bg-background rounded border px-1.5 py-0.5 font-mono text-xs">Cmd/Ctrl + Shift + P</kbd>) and
          choose <strong className="text-foreground">Copilot Global</strong>.
        </Text>
        <JsonBlock value={copilotConfig(name, config)} />
        <Text>
          The older <InlineCode>.vscode/mcp.json</InlineCode> file with a <InlineCode>servers</InlineCode> key belongs
          to VS Code&apos;s Local agent, which Microsoft plans to remove in February 2027.
        </Text>
      </Step>
      <Step number={3} title="Copilot CLI">
        <Text>If you use the Copilot CLI in a terminal, this command adds the server to the same file:</Text>
        <Command value={copilotCliCommand(name, config)} />
      </Step>
      <ClientSources
        links={[
          {
            href: "https://code.visualstudio.com/docs/agent-customization/mcp-servers",
            label: "VS Code MCP documentation",
          },
          {
            href: "https://code.visualstudio.com/docs/agents/reference/mcp-configuration",
            label: "VS Code MCP configuration reference",
          },
          {
            href: "https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers",
            label: "Copilot CLI MCP documentation",
          },
        ]}
      />
    </>
  )
}

function AntigravityTab({ name, config }: ClientTabProps) {
  const command = antigravityCommand(name, config)
  const fileConfig = antigravityConfig(name, config)
  const sources = (
    <ClientSources
      links={[
        { href: "https://antigravity.google/docs/mcp", label: "Antigravity MCP documentation" },
        { href: "https://antigravity.google/docs/cli/gcli-migration", label: "Migrating from Gemini CLI" },
        { href: "https://geminicli.com/docs/tools/mcp-server/", label: "Gemini CLI MCP documentation" },
      ]}
    />
  )
  return (
    <>
      <Hint>
        Google replaced Gemini CLI with Antigravity in June 2026. The Antigravity CLI (<InlineCode>agy</InlineCode>) and
        the Antigravity app share one MCP configuration.
      </Hint>
      {command && fileConfig ? (
        <>
          <Step number={1} title="Install the Antigravity CLI">
            <Command value="curl -fsSL https://antigravity.google/cli/install.sh | bash" />
            <Text>
              On Windows, run <InlineCode>irm https://antigravity.google/cli/install.ps1 | iex</InlineCode> in
              PowerShell instead.
            </Text>
          </Step>
          <Step number={2} title="Add the MCP server">
            <Command value={command} />
          </Step>
          <Step number={3} title="Or edit the configuration file">
            <Text>
              Add this to <InlineCode>~/.gemini/config/mcp_config.json</InlineCode> for all projects, or to{" "}
              <InlineCode>.agents/mcp_config.json</InlineCode> in one project folder:
            </Text>
            <JsonBlock value={fileConfig} />
          </Step>
        </>
      ) : (
        <Unsupported client="Antigravity" />
      )}
      <Step title="Still using Gemini CLI?">
        <Text>
          Gemini CLI reads its servers from <InlineCode>~/.gemini/settings.json</InlineCode>. Add this there:
        </Text>
        <JsonBlock value={geminiCliConfig(name, config)} />
      </Step>
      {sources}
    </>
  )
}

function DevinTab({ name, config }: ClientTabProps) {
  const command = devinCommand(name, config)
  return (
    <>
      <Hint>
        Devin Desktop is the new name of the Windsurf editor since June 2026. Its local agent reads MCP servers in the
        same format as the Devin CLI.
      </Hint>
      <Step number={1} title="Edit the configuration file">
        <Text>
          Add this to <InlineCode>~/.config/devin/mcp_config.json</InlineCode> on macOS and Linux, or to{" "}
          <InlineCode>%APPDATA%\devin\mcp_config.json</InlineCode> on Windows. For a single project, use{" "}
          <InlineCode>.devin/mcp_config.json</InlineCode> in the project folder.
        </Text>
        <JsonBlock value={devinConfig(name, config)} />
      </Step>
      {command && (
        <Step number={2} title="Or use the Devin CLI">
          <Command value={command} />
        </Step>
      )}
      <Step number={command ? 3 : 2} title="Check the server">
        <Text>
          In Devin Desktop, open the <strong className="text-foreground">Customize</strong> page from the Agents window
          and click <strong className="text-foreground">MCPs</strong>.
        </Text>
      </Step>
      <ClientSources
        links={[
          {
            href: "https://docs.devin.ai/desktop/devin-local/customizations",
            label: "Devin Desktop MCP documentation",
          },
          {
            href: "https://docs.devin.ai/cli/extensibility/mcp/configuration",
            label: "Devin MCP configuration reference",
          },
        ]}
      />
    </>
  )
}

function ZedTab({ name, config }: ClientTabProps) {
  return (
    <>
      <Hint>Zed calls MCP servers &quot;context servers&quot; and keeps them in its settings file.</Hint>
      <Step number={1} title="Open the settings">
        <Text>
          Run <strong className="text-foreground">zed: open settings file</strong> from the command palette. You can
          also go to <strong className="text-foreground">Settings → AI → MCP Servers</strong> and click{" "}
          <strong className="text-foreground">Add Server</strong>.
        </Text>
      </Step>
      <Step number={2} title="Add the server">
        <JsonBlock value={zedConfig(name, config)} />
        {config.transport !== "stdio" && (
          <Text>If the server needs a login, Zed asks you to sign in when it first connects.</Text>
        )}
      </Step>
      <ClientSources links={[{ href: "https://zed.dev/docs/ai/mcp", label: "Zed MCP documentation" }]} />
    </>
  )
}

function LMStudioTab({ name, config }: ClientTabProps) {
  return (
    <>
      <Hint>LM Studio supports local and remote MCP servers from version 0.3.17.</Hint>
      <Step number={1} title="One-click install (recommended)" highlight>
        <Text>The button opens LM Studio and asks you to confirm the server.</Text>
        <InstallButton href={lmStudioInstallLink(name, config)}>Add to LM Studio</InstallButton>
      </Step>
      <Step number={2} title="Manual configuration">
        <Text>
          In LM Studio, open the <strong className="text-foreground">Program</strong> tab in the right sidebar and
          choose <strong className="text-foreground">Install → Edit mcp.json</strong>. Then add this:
        </Text>
        <JsonBlock value={lmStudioConfig(name, config)} />
      </Step>
      <ClientSources
        links={[
          { href: "https://lmstudio.ai/docs/app/mcp", label: "LM Studio MCP documentation" },
          { href: "https://lmstudio.ai/docs/app/mcp/deeplink", label: "About LM Studio install links" },
        ]}
      />
    </>
  )
}

const CLIENT_TABS = [
  { value: "claude", label: "Claude", Component: ClaudeTab },
  { value: "claude-code", label: "Claude Code", Component: ClaudeCodeTab },
  { value: "codex", label: "Codex & ChatGPT", Component: CodexTab },
  { value: "grok-build", label: "Grok Build (Cursor)", Component: GrokBuildTab },
  { value: "vscode", label: "VS Code & Copilot", Component: VSCodeTab },
  { value: "antigravity", label: "Antigravity", Component: AntigravityTab },
  { value: "devin", label: "Devin Desktop", Component: DevinTab },
  { value: "zed", label: "Zed", Component: ZedTab },
  { value: "lm-studio", label: "LM Studio", Component: LMStudioTab },
] as const

const tabContentClass = "mt-4 space-y-4"

interface InstallationDisplayProps {
  installationConfig: unknown
  identifier: string
}

export function InstallationDisplay({ installationConfig, identifier }: InstallationDisplayProps) {
  const config = parseInstallationConfig(installationConfig)
  if (!config) {
    return null
  }

  const name = getServerKey(identifier)
  const command = config.transport === "stdio" ? config.command : null
  const transportLabel = { stdio: "stdio", http: "Streamable HTTP", sse: "SSE" }[config.transport]

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <CardTitle className="text-xl" asChild>
            <h2>Installation</h2>
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={config.transport === "stdio" ? "secondary" : "default"}>{transportLabel}</Badge>
            {command === "npx" && <Badge variant="outline">npm</Badge>}
            {(command === "uvx" || command === "uv") && <Badge variant="outline">Python</Badge>}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <Alert variant="warning">
          <ShieldAlert aria-hidden />
          <AlertDescription>
            <p>
              <strong>Security notice:</strong> A local MCP server runs on your computer with your user permissions, and
              a remote server receives everything your assistant sends to it. Only install a server if you trust its
              maintainers and have looked at its repository.
            </p>
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="mcp-json" className="w-full">
          <ScrollableTabsList>
            <TabsTrigger value="mcp-json" className="px-3">
              mcp.json
            </TabsTrigger>
            {CLIENT_TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="px-3">
                {tab.label}
              </TabsTrigger>
            ))}
          </ScrollableTabsList>

          <TabsContent value="mcp-json" className={tabContentClass}>
            <Hint>
              This is the server&apos;s configuration in the common <InlineCode>mcpServers</InlineCode> format. Clients
              store it in different files and some use other field names for remote servers, so the other tabs show the
              exact steps for each client.
            </Hint>
            <Step number={1} title="MCP server configuration">
              <JsonBlock value={{ mcpServers: { [name]: installationConfig } }} />
            </Step>
            <DocLinks
              links={[
                { href: "/docs/registry/using-tools", label: "Installation guide for all clients" },
                { href: "https://modelcontextprotocol.io/", label: "Model Context Protocol documentation" },
              ]}
            />
          </TabsContent>

          {CLIENT_TABS.map(({ value, Component }) => (
            <TabsContent key={value} value={value} className={tabContentClass}>
              <Component name={name} config={config} />
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  )
}
