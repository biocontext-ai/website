import { expect, test } from "@playwright/test"

test.describe("llms.txt", () => {
  test("follows the llms.txt structure", async ({ request }) => {
    const response = await request.get("/llms.txt")
    expect(response.status()).toBe(200)
    expect(response.headers()["content-type"]).toContain("text/plain")

    const text = await response.text()
    const lines = text.split("\n")
    expect(lines[0]).toBe("# BioContextAI")
    expect(lines.find((line) => line.trim().length > 0 && !line.startsWith("# "))).toMatch(/^> /)
    expect(text.match(/^# /gm)).toHaveLength(1)

    for (const heading of [
      "## Search and read the registry",
      "## Install a server",
      "## BioContextAI Knowledgebase MCP",
      "## Documentation",
      "## Chat",
      "## Contribute a server",
      "## Rate limits and terms",
      "## Optional",
    ]) {
      expect(text).toContain(heading)
    }

    expect(text).toContain("/api/v0.1/servers")
    expect(text).toContain("/api/v1/registry")
    expect(text).toContain("https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json")
    expect(text).toMatch(/^- \[[^\]]+\]\([^)]+\)/m)
  })

  test("llms-full.txt adds every registry server", async ({ request }) => {
    const response = await request.get("/llms-full.txt")
    expect(response.status()).toBe(200)
    expect(response.headers()["content-type"]).toContain("text/plain")

    const text = await response.text()
    expect(text.startsWith("# BioContextAI\n")).toBe(true)
    expect(text).toContain("## All registry servers")

    const list = await (await request.get("/api/v0.1/servers", { params: { limit: 100 } })).json()
    for (const entry of list.servers as { server: { name: string } }[]) {
      expect(text).toContain(`\`${entry.server.name}\``)
      expect(text).toContain(`/api/v0.1/servers/${encodeURIComponent(entry.server.name)}/versions/latest`)
    }
  })
})
