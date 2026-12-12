export function buildLlmsTxt(baseUrl: string): string {
  const api = `${baseUrl}/api`

  return `# BioContextAI

> BioContextAI is a community-run, open-source registry of Model Context Protocol (MCP) servers for biomedical research. It lists servers that give AI assistants access to biomedical databases and tools, and explains how to install each one. It also maintains a free proof-of-concept MCP server that runs on the user's own computer (the BioContextAI Knowledgebase MCP), and a chat interface for trying registry servers out.

BioContextAI is not a model or an agent. If you are an agent looking for a biomedical tool, search the registry, read the entry of the server you need and follow its installation instructions. Every server in the registry is open source and free for academic research.

## Search and read the registry

Use the v0.1 API when you need a standard format. It follows the official MCP Registry API, so every entry is a server.json document (schema: https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json).

- [List servers (v0.1)](${api}/v0.1/servers?limit=30): one page of servers, sorted by name. Add \`search=<text>\` to filter by name, description or keyword. Pass \`metadata.nextCursor\` back as \`cursor\` to get the next page; the default page size is 30 and the maximum is 100.
- [Get one server (v0.1)](${api}/v0.1/servers/io.github.biocontext-ai%2Fknowledgebase-mcp/versions/latest): the URL-encoded server name followed by \`/versions/latest\`. The BioContextAI identifier (\`owner/repo\`) works in place of the name.
- [Tools of one server](${api}/v0.1/x/ai.biocontext/tools/io.github.biocontext-ai%2Fknowledgebase-mcp): the tools BioContextAI found for a server, with their input schemas, paginated like the list.
- [OpenAPI description of v0.1](${api}/v0.1/openapi.yaml): all parameters and response shapes, including the BioContextAI fields under \`_meta["ai.biocontext/registry"]\`.
- [List servers (v1)](${api}/v1/registry): the older BioContextAI format. It returns all servers at once with Schema.org fields, review summaries and star counts.
- [Get one server (v1)](${api}/v1/registry/biocontext-ai/knowledgebase-mcp): one server by identifier, with its README, tools and reviews.
- [Schema.org export](${baseUrl}/registry.json): the whole registry as Schema.org SoftwareApplication records.

A v0.1 list response looks like this (shortened):

\`\`\`json
{
  "servers": [
    {
      "server": {
        "$schema": "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json",
        "name": "io.github.biocontext-ai/knowledgebase-mcp",
        "title": "BioContextAI Knowledgebase MCP",
        "description": "Short description, at most 100 characters…",
        "version": "0.0.0-bc.3f9a1c2b7d4e",
        "repository": { "url": "https://github.com/biocontext-ai/knowledgebase-mcp", "source": "github" },
        "packages": [{ "registryType": "pypi", "identifier": "biocontext_kb", "runtimeHint": "uvx", "transport": { "type": "stdio" } }],
        "_meta": { "ai.biocontext/registry": { "verified": false, "identifier": "biocontext-ai/knowledgebase-mcp", "pageUrl": "${baseUrl}/registry/biocontext-ai/knowledgebase-mcp", "description": "Full description", "keywords": [] } }
      },
      "_meta": { "ai.biocontext/registry": { "status": "active", "isLatest": true, "toolCount": 0, "githubStars": 0 } }
    }
  ],
  "metadata": { "count": 1, "nextCursor": "opaque-string" }
}
\`\`\`

Example requests:

\`\`\`bash
curl "${api}/v0.1/servers?search=protein&limit=10"
curl "${api}/v0.1/servers/io.github.biocontext-ai%2Fknowledgebase-mcp/versions/latest"
\`\`\`

When \`verified\` is false, BioContextAI made up the name from the repository and the name is not registered in the official MCP Registry. Each server has exactly one version, which changes whenever the entry changes. Package versions are usually not pinned. Entries without \`packages\` or \`remotes\` need the manual instructions on their server page.

## Install a server

- [Registry](${baseUrl}/registry): browse and search all servers. Each server page shows how to install that server.
- [Using registry tools](${baseUrl}/docs/registry/using-tools): how to add a server to Claude, Claude Code, Codex, Grok Build (formerly Cursor), VS Code, Antigravity and other clients.
- [VS Code and GitHub Copilot](${baseUrl}/docs/registry/mcp-registry#vs-code-and-github-copilot): these clients can use BioContextAI as an MCP registry. Set the registry base URL to \`${api}\`.

## BioContextAI Knowledgebase MCP

- [Knowledgebase MCP overview](${baseUrl}/docs/knowledgebase): a free MCP server with tools for STRING, Reactome, UniProt, the Human Protein Atlas, Open Targets, Europe PMC and more. It runs locally: the client starts it with \`uvx biocontext_kb\` (stdio transport). There is no hosted endpoint.
- [Use it in a code assistant](${baseUrl}/docs/knowledgebase/ide): configuration for VS Code, Grok Build, Claude Code, Codex, Antigravity, Devin Desktop and Zed.
- [Use it in a chatbot](${baseUrl}/docs/knowledgebase/chatbot): configuration for Claude Desktop, the ChatGPT desktop app, LM Studio and other chat apps that can start local servers.
- [Source code](https://github.com/biocontext-ai/knowledgebase-mcp): the Python package \`biocontext_kb\` and its list of tools.

## Documentation

- [Introduction](${baseUrl}/docs): what BioContextAI is and is not.
- [About the registry](${baseUrl}/docs/registry): how servers are listed and kept up to date.
- [Public API](${baseUrl}/docs/registry/api): the v1 and v0.1 APIs in detail.
- [BioContextAI and the official MCP Registry](${baseUrl}/docs/registry/mcp-registry): how server names and the verified flag work, and how the hourly sync with registry.modelcontextprotocol.io updates them.
- [MCP server template](${baseUrl}/docs/registry/template): a starter project for building a new biomedical MCP server.

## Chat

- [BioContextAI Chat](${baseUrl}/chat): a proof-of-concept chat in which a language model uses registry servers that have a public URL. It starts without any server, so the user adds servers from the registry. It needs a BioContextAI account and the user's own API key from Google, Anthropic, OpenAI or Groq. Conversations and keys stay in the browser.

## Contribute a server

- [Contributing guide](${baseUrl}/docs/registry/contributing): the requirements are a biomedical focus, an open-source license and free academic access.
- [Metadata editor](${baseUrl}/registry/editor): creates the \`meta.yaml\` (and optionally \`mcp.json\`) file for a submission.
- [Registry repository](https://github.com/biocontext-ai/registry): submit the files as a pull request. Accepted servers appear on the website after the next import.

## Rate limits and terms

- Rate limits: the v0.1 API allows 1000 requests per hour per IP address. Beyond that it answers with HTTP 429 and a Retry-After header. Responses can be up to a few minutes old, so please cache them on your side instead of polling.
- [Terms](${baseUrl}/legal/terms): server descriptions and READMEs come from third-party repositories and remain the work of their authors.
- [Privacy policy](${baseUrl}/legal/privacy)

## Cite

- [BioContextAI is a community hub for agentic biomedical systems](https://www.nature.com/articles/s41587-025-02900-9): our Correspondence in Nature Biotechnology (2025), DOI 10.1038/s41587-025-02900-9. Please cite it when BioContextAI helps your work.

## Optional

- [Full server list](${baseUrl}/llms-full.txt): this file plus every registry server with its links.
- [Website source code](https://github.com/biocontext-ai/website)
`
}
