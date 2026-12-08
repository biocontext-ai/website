import { expect, test, type APIRequestContext } from "@playwright/test"

const SCHEMA_URL = "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json"
const NAME_PATTERN = /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/
const META_KEY = "ai.biocontext/registry"

interface ServerResponse {
  server: {
    $schema: string
    name: string
    title?: string
    description: string
    version: string
    repository?: { url: string; source: string }
    websiteUrl?: string
    packages?: { registryType: string; identifier: string; transport: { type: string } }[]
    remotes?: { type: string; url: string }[]
    _meta: Record<string, { verified: boolean; identifier: string; pageUrl: string; description: string }>
  }
  _meta: Record<string, { status: string; isLatest: boolean; toolCount: number; toolsUrl: string; updatedAt: string }>
}

interface ServerList {
  servers: ServerResponse[]
  metadata: { count: number; nextCursor?: string }
}

async function listAll(request: APIRequestContext, limit: number): Promise<ServerResponse[]> {
  const all: ServerResponse[] = []
  let cursor: string | undefined
  for (let page = 0; page < 200; page++) {
    const params: Record<string, string | number> = { limit }
    if (cursor) params.cursor = cursor
    const response = await request.get("/api/v0.1/servers", { params })
    expect(response.status()).toBe(200)
    const body = (await response.json()) as ServerList
    expect(body.metadata.count).toBe(body.servers.length)
    expect(body.servers.length).toBeLessThanOrEqual(limit)
    all.push(...body.servers)
    cursor = body.metadata.nextCursor
    if (!cursor) break
  }
  return all
}

function expectValidServerResponse(entry: ServerResponse) {
  const { server } = entry
  expect(server.$schema).toBe(SCHEMA_URL)
  expect(server.name).toMatch(NAME_PATTERN)
  expect(server.name.length).toBeGreaterThanOrEqual(3)
  expect(server.name.length).toBeLessThanOrEqual(200)
  expect(server.description.length).toBeGreaterThanOrEqual(1)
  expect(server.description.length).toBeLessThanOrEqual(100)
  expect(server.version).toMatch(/^\S{1,255}$/)
  if (server.title !== undefined) expect(server.title.length).toBeLessThanOrEqual(100)
  for (const pkg of server.packages ?? []) {
    expect(["npm", "pypi"]).toContain(pkg.registryType)
    expect(pkg.identifier.length).toBeGreaterThan(0)
    expect(pkg.transport.type).toBe("stdio")
  }
  for (const remote of server.remotes ?? []) {
    expect(["streamable-http", "sse"]).toContain(remote.type)
    expect(remote.url).toMatch(/^https?:\/\/\S+$/)
  }

  const serverMeta = server._meta[META_KEY]
  expect(typeof serverMeta.verified).toBe("boolean")
  expect(serverMeta.identifier).toContain("/")
  expect(serverMeta.pageUrl).toContain("/registry/")

  const responseMeta = entry._meta[META_KEY]
  expect(["active", "deprecated"]).toContain(responseMeta.status)
  expect(responseMeta.isLatest).toBe(true)
  expect(typeof responseMeta.toolCount).toBe("number")
  expect(responseMeta.toolsUrl).toContain("/api/v0.1/x/ai.biocontext/tools/")
}

test.describe("Registry API v0.1", () => {
  test("lists servers in the MCP registry format with CORS and cache headers", async ({ request }) => {
    const response = await request.get("/api/v0.1/servers")
    expect(response.status()).toBe(200)
    expect(response.headers()["access-control-allow-origin"]).toBe("*")
    expect(response.headers()["cache-control"]).toContain("s-maxage")

    const body = (await response.json()) as ServerList
    expect(Array.isArray(body.servers)).toBe(true)
    expect(body.servers.length).toBeLessThanOrEqual(30)
    test.skip(body.servers.length === 0, "No servers in the database")

    for (const entry of body.servers) expectValidServerResponse(entry)
  })

  test("pages through every server with an opaque cursor", async ({ request }) => {
    const firstPage = (await (await request.get("/api/v0.1/servers", { params: { limit: 100 } })).json()) as ServerList
    test.skip(firstPage.servers.length === 0, "No servers in the database")

    const paged = await listAll(request, 7)
    const names = paged.map((entry) => entry.server.name)
    expect(new Set(names).size).toBe(names.length)
    expect([...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual(names)

    if (!firstPage.metadata.nextCursor) {
      expect(names).toEqual(firstPage.servers.map((entry) => entry.server.name))
    }
    for (const entry of paged) expectValidServerResponse(entry)
  })

  test("caps the page size at 100 and rejects invalid parameters", async ({ request }) => {
    const capped = (await (await request.get("/api/v0.1/servers", { params: { limit: 500 } })).json()) as ServerList
    expect(capped.servers.length).toBeLessThanOrEqual(100)

    const invalidParams: Record<string, string>[] = [
      { limit: "abc" },
      { limit: "0" },
      { cursor: "not-a-cursor" },
      { updated_since: "yesterday" },
    ]
    for (const params of invalidParams) {
      const response = await request.get("/api/v0.1/servers", { params })
      expect(response.status()).toBe(400)
      expect(await response.json()).toHaveProperty("error")
    }
  })

  test("filters by search, version and updated_since", async ({ request }) => {
    const all = await listAll(request, 100)
    test.skip(all.length === 0, "No servers in the database")
    const sample = all[0]

    const term = sample.server.name.split("/")[1].slice(0, 6)
    const searched = (await (
      await request.get("/api/v0.1/servers", { params: { search: term, limit: 100 } })
    ).json()) as ServerList
    expect(searched.servers.map((entry) => entry.server.name)).toContain(sample.server.name)

    const latest = (await (
      await request.get("/api/v0.1/servers", { params: { version: "latest", limit: 100 } })
    ).json()) as ServerList
    expect(latest.servers.length).toBe(Math.min(all.length, 100))

    const exact = (await (
      await request.get("/api/v0.1/servers", { params: { version: sample.server.version, limit: 100 } })
    ).json()) as ServerList
    expect(exact.servers.map((entry) => entry.server.name)).toContain(sample.server.name)

    const future = (await (
      await request.get("/api/v0.1/servers", { params: { updated_since: "2999-01-01T00:00:00Z" } })
    ).json()) as ServerList
    expect(future.servers).toHaveLength(0)
  })

  test("resolves a server by encoded name, raw slash and identifier", async ({ request }) => {
    const list = (await (await request.get("/api/v0.1/servers", { params: { limit: 1 } })).json()) as ServerList
    test.skip(list.servers.length === 0, "No servers in the database")
    const { server } = list.servers[0]
    const encoded = encodeURIComponent(server.name)
    const [namespace, repo] = server.name.split("/")

    for (const path of [
      `/api/v0.1/servers/${encoded}/versions/latest`,
      `/api/v0.1/servers/${namespace}/${repo}/versions/latest`,
      `/api/v0.1/servers/${encoded}/versions/${encodeURIComponent(server.version)}`,
      `/api/v0.1/servers/${encodeURIComponent(server._meta[META_KEY].identifier)}/versions/latest`,
    ]) {
      const response = await request.get(path)
      expect(response.status(), path).toBe(200)
      expect(response.headers()["access-control-allow-origin"]).toBe("*")
      const body = (await response.json()) as ServerResponse
      expect(body.server.name).toBe(server.name)
      expect(body.server.version).toBe(server.version)
      expectValidServerResponse(body)
    }

    const versions = await request.get(`/api/v0.1/servers/${encoded}/versions`)
    expect(versions.status()).toBe(200)
    const versionList = (await versions.json()) as ServerList
    expect(versionList.servers).toHaveLength(1)
    expect(versionList.servers[0].server.version).toBe(server.version)
  })

  test("returns 404 for unknown servers, versions and paths", async ({ request }) => {
    const list = (await (await request.get("/api/v0.1/servers", { params: { limit: 1 } })).json()) as ServerList
    test.skip(list.servers.length === 0, "No servers in the database")
    const encoded = encodeURIComponent(list.servers[0].server.name)

    for (const path of [
      "/api/v0.1/servers/io.github.does-not-exist%2Fnothing/versions/latest",
      `/api/v0.1/servers/${encoded}/versions/99.99.99`,
      `/api/v0.1/servers/${encoded}`,
    ]) {
      const response = await request.get(path)
      expect(response.status(), path).toBe(404)
      expect(await response.json()).toHaveProperty("error")
    }
  })

  test("answers CORS preflight requests", async ({ request }) => {
    const response = await request.fetch("/api/v0.1/servers", { method: "OPTIONS" })
    expect(response.status()).toBe(204)
    expect(response.headers()["access-control-allow-origin"]).toBe("*")
    expect(response.headers()["access-control-allow-methods"]).toContain("GET")
  })

  test("lists the tools of a server through the extension endpoint", async ({ request }) => {
    const all = await listAll(request, 100)
    const withTools = all.find((entry) => entry._meta[META_KEY].toolCount > 0)
    test.skip(!withTools, "No server with tools in the database")
    if (!withTools) return

    const toolCount = withTools._meta[META_KEY].toolCount
    const seen = new Set<string>()
    let cursor: string | undefined
    let pages = 0
    do {
      const params: Record<string, string | number> = { limit: 100 }
      if (cursor) params.cursor = cursor
      const response = await request.get(withTools._meta[META_KEY].toolsUrl.replace(/^https?:\/\/[^/]+/, ""), {
        params,
      })
      expect(response.status()).toBe(200)
      const body = (await response.json()) as {
        server: { name: string }
        tools: { name: string }[]
        metadata: { count: number; total: number; nextCursor?: string }
      }
      expect(body.server.name).toBe(withTools.server.name)
      expect(body.metadata.total).toBe(toolCount)
      body.tools.forEach((tool, index) => seen.add(`${tool.name}#${pages}-${index}`))
      cursor = body.metadata.nextCursor
      pages++
    } while (cursor && pages < 100)

    expect(seen.size).toBe(toolCount)
  })

  test("serves the OpenAPI description as YAML and JSON", async ({ request }) => {
    const yaml = await request.get("/api/v0.1/openapi.yaml")
    expect(yaml.status()).toBe(200)
    expect(await yaml.text()).toContain("/v0.1/servers/{serverName}/versions/{version}")

    const json = await request.get("/api/v0.1/openapi.json")
    expect(json.status()).toBe(200)
    const spec = (await json.json()) as { openapi: string; paths: Record<string, unknown> }
    expect(spec.openapi).toBe("3.1.0")
    expect(Object.keys(spec.paths)).toContain("/v0.1/servers")
  })

  test("keeps the v1 registry endpoint unchanged", async ({ request }) => {
    const response = await request.get("/api/v1/registry")
    expect(response.status()).toBe(200)
    const body = await response.json()
    expect(body.success).toBe(true)
    expect(Array.isArray(body.data)).toBe(true)
    expect(body.meta.version).toBe("v1")
  })
})
