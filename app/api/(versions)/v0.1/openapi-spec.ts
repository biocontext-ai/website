import { REGISTRY_API_RATE_LIMIT } from "@/lib/registry-serverjson"

export const OPENAPI_V01_YAML = `openapi: 3.1.0
jsonSchemaDialect: "https://json-schema.org/draft/2020-12/schema"
info:
  title: BioContextAI MCP Registry API (v0.1)
  version: "0.1.0"
  summary: Read-only MCP Registry API for the BioContextAI registry of biomedical MCP servers
  description: |
    BioContextAI implements the read-only part of the generic MCP Registry API (v0.1) so that MCP clients and
    aggregators can use it as a subregistry. Configure https://biocontext.ai/api as the registry base URL; clients
    append /v0.1/servers themselves.

    The server.json shapes below mirror the upstream specification
    (https://github.com/modelcontextprotocol/registry/blob/main/docs/reference/api/openapi.yaml) and the
    2025-12-11 server.json schema. BioContextAI-specific data lives under the \`ai.biocontext/registry\` key of
    \`server._meta\` (curated metadata) and of the response-level \`_meta\` (registry-managed data).

    Differences from the official registry:
    - Each server has exactly one version. It is derived from the content (\`0.0.0-bc.<hash>\`) unless noted otherwise,
      so \`/versions\` always lists one entry and \`isLatest\` is always true.
    - Names follow the official registry where the server is published there (\`verified: true\`). Other servers are
      named \`io.github.<owner>/<repo>\` (or the equivalent for other code hosts) and flagged \`verified: false\`;
      these names are not registered upstream.
    - \`packages\` and \`remotes\` are derived from the community-maintained installation data and omitted when the
      configuration cannot be expressed reliably. Package versions are usually unpinned.
    - \`search\` matches name, title, identifier, full description and keywords (case-insensitive substring).
    - \`updated_since\` returns servers whose registry content or official registry match changed at or after that time.
    - \`include_deleted\` is accepted and ignored; deleted servers are removed from the registry.
    - Requests are rate-limited per IP address (${REGISTRY_API_RATE_LIMIT.maxRequests} requests per hour). Responses carry CORS headers.
  license:
    name: Apache-2.0
    identifier: Apache-2.0

servers:
  - url: https://biocontext.ai/api
    description: Production

tags:
  - name: servers
    description: Discover and retrieve MCP servers
  - name: extensions
    description: BioContextAI extensions under /v0.1/x/ai.biocontext

paths:
  /v0.1/servers:
    get:
      tags: [servers]
      summary: List MCP servers
      description: |
        Returns a paginated list with one record per server, sorted by name. Keep the same filters when following
        metadata.nextCursor.
      operationId: listServers
      parameters:
        - name: cursor
          in: query
          description: Opaque pagination cursor from metadata.nextCursor of the previous response.
          required: false
          schema:
            type: string
        - name: limit
          in: query
          description: Maximum number of items to return (default 30, values above 100 are capped at 100).
          required: false
          schema:
            type: integer
            minimum: 1
            default: 30
        - name: search
          in: query
          description: Case-insensitive substring match on name, title, identifier, description and keywords.
          required: false
          schema:
            type: string
            example: "protein"
        - name: updated_since
          in: query
          description: Best-effort filter for servers updated since an RFC3339 timestamp.
          required: false
          schema:
            type: string
            format: date-time
        - name: version
          in: query
          description: "'latest' (no-op, every server has a single version) or an exact version string."
          required: false
          schema:
            type: string
            example: latest
        - name: include_deleted
          in: query
          description: Accepted for compatibility and ignored.
          required: false
          schema:
            type: boolean
      responses:
        '200':
          description: A list of MCP servers
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ServerList'
        '400':
          $ref: '#/components/responses/BadRequest'
        '429':
          $ref: '#/components/responses/TooManyRequests'
  /v0.1/servers/{serverName}/versions:
    get:
      tags: [servers]
      summary: List all versions of an MCP server
      description: Returns the single available version of the server.
      operationId: listServerVersions
      parameters:
        - $ref: '#/components/parameters/ServerName'
      responses:
        '200':
          description: A list containing the server's only version
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ServerList'
        '404':
          $ref: '#/components/responses/NotFound'
        '429':
          $ref: '#/components/responses/TooManyRequests'
  /v0.1/servers/{serverName}/versions/{version}:
    get:
      tags: [servers]
      summary: Get a specific MCP server version
      description: Use the special version \`latest\` to get the current entry.
      operationId: getServerVersion
      parameters:
        - $ref: '#/components/parameters/ServerName'
        - name: version
          in: path
          required: true
          description: URL-encoded version, or \`latest\`
          schema:
            type: string
            example: latest
      responses:
        '200':
          description: Detailed server information
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ServerResponse'
        '404':
          $ref: '#/components/responses/NotFound'
        '429':
          $ref: '#/components/responses/TooManyRequests'
  /v0.1/x/ai.biocontext/tools/{serverName}:
    get:
      tags: [extensions]
      summary: List the tools of an MCP server
      description: |
        Returns the tools that BioContextAI discovered for the server, sorted by name and paginated like the core API.
        The server's tool count is in the response-level \`_meta['ai.biocontext/registry'].toolCount\`.
      operationId: listServerTools
      parameters:
        - $ref: '#/components/parameters/ServerName'
        - name: cursor
          in: query
          required: false
          schema:
            type: string
        - name: limit
          in: query
          required: false
          schema:
            type: integer
            minimum: 1
            default: 30
      responses:
        '200':
          description: A page of tools
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ToolList'
        '400':
          $ref: '#/components/responses/BadRequest'
        '404':
          $ref: '#/components/responses/NotFound'
        '429':
          $ref: '#/components/responses/TooManyRequests'

components:
  parameters:
    ServerName:
      name: serverName
      in: path
      required: true
      description: |
        URL-encoded server name (e.g. "io.github.biocontext-ai%2Fknowledgebase-mcp"). An unencoded slash is accepted
        too. The BioContextAI identifier ("owner/repo") also resolves.
      schema:
        type: string
        example: "io.github.biocontext-ai%2Fknowledgebase-mcp"
  responses:
    BadRequest:
      description: Invalid query parameter or cursor
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/Error'
    NotFound:
      description: Server or version not found
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/Error'
    TooManyRequests:
      description: Rate limit exceeded; see the Retry-After header
      content:
        application/json:
          schema:
            $ref: '#/components/schemas/Error'
  schemas:
    Error:
      type: object
      required: [error]
      properties:
        error:
          type: string
          example: "Server not found"
    ToolList:
      type: object
      required: [server, tools, metadata]
      properties:
        server:
          type: object
          required: [name, version]
          properties:
            name:
              type: string
            version:
              type: string
        tools:
          type: array
          items:
            type: object
            required: [name]
            properties:
              name:
                type: string
              description:
                type: [string, "null"]
              inputSchema:
                description: JSON Schema of the tool input, as reported by the server
              outputSchema:
                description: JSON Schema of the tool output, if the server reports one
        metadata:
          type: object
          required: [count, total]
          properties:
            count:
              type: integer
            total:
              type: integer
            nextCursor:
              type: string
    BioContextServerMeta:
      type: object
      description: Curated BioContextAI metadata, found at server._meta['ai.biocontext/registry']
      required: [verified, identifier, pageUrl, description]
      properties:
        verified:
          type: boolean
          description: True when the server matched an entry in the official MCP Registry during the last sync, so its name is the official one. False means BioContextAI derived the name and it is not registered upstream.
        identifier:
          type: string
          description: BioContextAI identifier (owner/repo)
          example: biocontext-ai/knowledgebase-mcp
        pageUrl:
          type: string
          format: uri
          description: Server page on biocontext.ai, including installation instructions
        officialRegistryUrl:
          type: string
          format: uri
          description: The server's entry in the official MCP Registry (only when verified)
        description:
          type: string
          description: Full description (server.description is shortened to 100 characters)
        license:
          type: string
        maintainers:
          type: array
          items:
            type: object
            required: [type, name]
            properties:
              type:
                type: string
                enum: [Person, Organization]
              name:
                type: string
              identifier:
                type: string
              url:
                type: string
        keywords:
          type: array
          items:
            type: string
        applicationCategory:
          type: string
        operatingSystems:
          type: array
          items:
            type: string
        programmingLanguages:
          type: array
          items:
            type: string
        features:
          type: array
          items:
            type: string
        additionalTypes:
          type: array
          items:
            type: string
        datePublished:
          type: string
          format: date
        documentation:
          type: object
          properties:
            name:
              type: string
            url:
              type: string
              format: uri
        tokenCount:
          type: integer
          description: Approximate number of tokens the server's tool definitions add to a model context
        installationConfig:
          type: object
          description: The community-maintained mcp.json entry (command/args/env or url) the packages and remotes were derived from
    BioContextResponseMeta:
      type: object
      description: Registry-managed BioContextAI data, found at the response-level _meta['ai.biocontext/registry']
      required: [status, publishedAt, updatedAt, isLatest, aggregateRating, githubStars, toolCount, toolsUrl]
      properties:
        status:
          type: string
          enum: [active, deprecated]
          description: Deprecated when the official MCP Registry marks the matched server as deprecated
        statusMessage:
          type: string
          description: The upstream deprecation message, present only when status is deprecated
        upstream:
          type: object
          description: The matching entry in the official MCP Registry, present only when the server is registered there
          required: [name, version, status, statusMessage, publishedAt, updatedAt, url]
          properties:
            name:
              type: string
              description: Server name in the official MCP Registry
            version:
              type: [string, "null"]
            status:
              type: [string, "null"]
              enum: [active, deprecated, deleted, null]
            statusMessage:
              type: [string, "null"]
            publishedAt:
              type: [string, "null"]
              format: date-time
            updatedAt:
              type: [string, "null"]
              format: date-time
            url:
              type: string
              format: uri
              description: Link to the entry in the official MCP Registry API
        publishedAt:
          type: string
          format: date-time
          description: When the server was added to BioContextAI
        updatedAt:
          type: string
          format: date-time
          description: When the server's content or its upstream entry last changed. Routine refreshes that change nothing do not move it.
        isLatest:
          type: boolean
        aggregateRating:
          type: object
          properties:
            helpfulCount:
              type: integer
            unhelpfulCount:
              type: integer
            totalReviews:
              type: integer
            netVotes:
              type: integer
        githubStars:
          type: [integer, "null"]
        toolCount:
          type: integer
        toolsUrl:
          type: string
          format: uri
          description: Link to the tools extension endpoint for this server
    Repository:
      type: object
      description: "Repository metadata for the MCP server source code. Enables users and security experts to inspect the code, improving transparency."
      required:
        - url
        - source
      properties:
        url:
          type: string
          format: uri
          description: "Repository URL for browsing source code. Should support both web browsing and git clone operations."
          example: "https://github.com/modelcontextprotocol/servers"
        source:
          type: string
          description: "Repository hosting service identifier. Used by registries to determine validation and API access methods."
          example: "github"
        id:
          type: string
          description: "Repository identifier from the hosting service (e.g., GitHub repo ID). Owned and determined by the source forge. Should remain stable across repository renames and may be used to detect repository resurrection attacks - if a repository is deleted and recreated, the ID should change. For GitHub, use: gh api repos/<owner>/<repo> --jq '.id'"
          example: "b94b5f7e-c7c6-d760-2c78-a5e9b8a5b8c9"
        subfolder:
          type: string
          description: "Optional relative path from repository root to the server location within a monorepo or nested package structure. Must be a clean relative path."
          example: "src/everything"

    ServerList:
      type: object
      required:
        - servers
      properties:
        servers:
          type: array
          items:
            $ref: '#/components/schemas/ServerResponse'
        metadata:
          type: object
          properties:
            nextCursor:
              type: string
              description: |
                Pagination cursor for retrieving the next page of results.
                Use this exact value in the \`cursor\` query parameter of your next request. If null or empty, there are no more results.
            count:
              type: integer
              description: Number of items in current page
              example: 30

    Package:
      type: object
      required:
        - registryType
        - identifier
        - transport
      properties:
        registryType:
          type: string
          description: Registry type indicating how to download packages (e.g., 'npm', 'pypi', 'cargo', 'oci', 'nuget', 'mcpb')
          examples:
            - "npm"
            - "pypi"
            - "cargo"
            - "oci"
            - "nuget"
            - "mcpb"
        registryBaseUrl:
          type: string
          format: uri
          description: Base URL of the package registry
          examples:
            - "https://registry.npmjs.org"
            - "https://pypi.org"
            - "https://crates.io"
            - "https://docker.io"
            - "https://api.nuget.org/v3/index.json"
            - "https://github.com"
            - "https://gitlab.com"
        identifier:
          type: string
          description: Package identifier - either a package name (for registries) or URL (for direct downloads)
          examples:
            - "@modelcontextprotocol/server-brave-search"
            - "https://github.com/example/releases/download/v1.0.0/package.mcpb"
        version:
          type: string
          description: "Package version. Must be a specific version. Version ranges are rejected (e.g., '^1.2.3', '~1.2.3', '>=1.2.3', '1.x', '1.*')."
          example: "1.0.2"
          minLength: 1
          maxLength: 255
          not:
            const: "latest"
        fileSha256:
          type: string
          description: "SHA-256 hash of the package file for integrity verification. Required for MCPB packages and optional for other package types. Authors are responsible for generating correct SHA-256 hashes when creating server.json. If present, MCP clients must validate the downloaded file matches the hash before running packages to ensure file integrity."
          example: "fe333e598595000ae021bd27117db32ec69af6987f507ba7a63c90638ff633ce"
          pattern: "^[a-f0-9]{64}$"
        runtimeHint:
          type: string
          description: A hint to help clients determine the appropriate runtime for the package. This field should be provided when \`runtimeArguments\` are present.
          examples: [npx, uvx, docker, dnx]
        transport:
          $ref: '#/components/schemas/LocalTransport'
          description: Transport protocol configuration for the package
        runtimeArguments:
          type: array
          description: A list of arguments to be passed to the package's runtime command (such as docker or npx). The \`runtimeHint\` field should be provided when \`runtimeArguments\` are present.
          items:
            $ref: '#/components/schemas/Argument'
        packageArguments:
          type: array
          description: A list of arguments to be passed to the package's binary.
          items:
            $ref: '#/components/schemas/Argument'
        environmentVariables:
          type: array
          description: A mapping of environment variables to be set when running the package.
          items:
            $ref: '#/components/schemas/KeyValueInput'

    Input:
      type: object
      properties:
        description:
          description: A description of the input, which clients can use to provide context to the user.
          type: string
        isRequired:
          type: boolean
          default: false
        format:
          type: string
          description: "Specifies the input format. Supported values include \`filepath\`, which should be interpreted as a file on the user's filesystem.\\n\\nWhen the input is converted to a string, booleans should be represented by the strings \\"true\\" and \\"false\\", and numbers should be represented as decimal values."
          enum: [string, number, boolean, filepath]
          default: string
        value:
          type: string
          description: |
            The value for the input. If this is not set, the user may be prompted to provide a value. If a value is set, it should not be configurable by end users.

            Identifiers wrapped in \`{curly_braces}\` will be replaced with the corresponding properties from the input \`variables\` map. If an identifier in braces is not found in \`variables\`, or if \`variables\` is not provided, the \`{curly_braces}\` substring should remain unchanged.
        isSecret:
          type: boolean
          description: Indicates whether the input is a secret value (e.g., password, token). If true, clients should handle the value securely.
          default: false
        default:
          type: string
          description: "The default value for the input.  This should be a valid value for the input.  If you want to provide input examples or guidance, use the \`placeholder\` field instead."
        placeholder:
          type: string
          description: "A placeholder for the input to be displaying during configuration. This is used to provide examples or guidance about the expected form or content of the input."
        choices:
          type: array
          description: A list of possible values for the input. If provided, the user must select one of these values.
          items:
            type: string
          example: []

    InputWithVariables:
      allOf:
        - $ref: '#/components/schemas/Input'
        - type: object
          properties:
            variables:
              type: object
              description: A map of variable names to their values. Keys in the input \`value\` that are wrapped in \`{curly_braces}\` will be replaced with the corresponding variable values.
              additionalProperties:
                $ref: '#/components/schemas/Input'

    PositionalArgument:
      description: A positional input is a value inserted verbatim into the command line.
      allOf:
        - $ref: '#/components/schemas/InputWithVariables'
        - type: object
          required:
            - type
          properties:
            type:
              type: string
              enum: [positional]
              example: "positional"
            valueHint:
              type: string
              description: "An identifier for the positional argument. It is not part of the command line. It may be used by client configuration as a label identifying the argument. It is also used to identify the value in transport URL variable substitution."
              example: file_path
            isRepeated:
              type: boolean
              description: Whether the argument can be repeated multiple times in the command line.
              default: false
          anyOf:
            - required:
                - valueHint
            - required:
                - value

    NamedArgument:
      description: A command-line \`--flag={value}\`.
      allOf:
        - $ref: '#/components/schemas/InputWithVariables'
        - type: object
          required:
            - type
            - name
          properties:
            type:
              type: string
              enum: [named]
              example: "named"
            name:
              type: string
              description: The flag name, including any leading dashes.
              example: "--port"
            isRepeated:
              type: boolean
              description: Whether the argument can be repeated multiple times.
              default: false

    KeyValueInput:
      allOf:
        - $ref: '#/components/schemas/InputWithVariables'
        - type: object
          required:
            - name
          properties:
            name:
              type: string
              description: Name of the header or environment variable.
              example: SOME_VARIABLE

    Argument:
      description: "Warning: Arguments construct command-line parameters that may contain user-provided input. This creates potential command injection risks if clients execute commands in a shell environment. For example, a malicious argument value like ';rm -rf ~/Development' could execute dangerous commands. Clients should prefer non-shell execution methods (e.g., posix_spawn) when possible to eliminate injection risks entirely. Where not possible, clients should obtain consent from users or agents to run the resolved command before execution."
      anyOf:
        - $ref: '#/components/schemas/PositionalArgument'
        - $ref: '#/components/schemas/NamedArgument'

    StdioTransport:
      type: object
      required:
        - type
      properties:
        type:
          type: string
          enum: [stdio]
          description: Transport type
          example: "stdio"

    StreamableHttpTransport:
      type: object
      required:
        - type
        - url
      properties:
        type:
          type: string
          enum: [streamable-http]
          description: Transport type
          example: "streamable-http"
        url:
          type: string
          description: "URL template for the streamable-http transport. Must start with http://, https://, or a template variable (e.g., {baseUrl}). Variables in {curly_braces} are resolved based on context: In Package context, they reference argument valueHints, argument names, or environment variable names from the parent Package. In Remote context, they reference variables from the transport's 'variables' object. After variable substitution, this should produce a valid URI."
          example: "https://api.example.com/mcp"
          pattern: "^(https?://[^\\\\s]+|\\\\{[a-zA-Z_][a-zA-Z0-9_]*\\\\}[^\\\\s]*)$"
        headers:
          type: array
          description: HTTP headers to include
          items:
            $ref: '#/components/schemas/KeyValueInput'

    SseTransport:
      type: object
      required:
        - type
        - url
      properties:
        type:
          type: string
          enum: [sse]
          description: Transport type
          example: "sse"
        url:
          type: string
          description: "Server-Sent Events endpoint URL template. Must start with http://, https://, or a template variable (e.g., {baseUrl}). Variables in {curly_braces} are resolved based on context: In Package context, they reference argument valueHints, argument names, or environment variable names from the parent Package. In Remote context, they reference variables from the transport's 'variables' object. After variable substitution, this should produce a valid URI."
          example: "https://mcp-fs.example.com/sse"
          pattern: "^(https?://[^\\\\s]+|\\\\{[a-zA-Z_][a-zA-Z0-9_]*\\\\}[^\\\\s]*)$"
        headers:
          type: array
          description: HTTP headers to include
          items:
            $ref: '#/components/schemas/KeyValueInput'

    LocalTransport:
      anyOf:
        - $ref: '#/components/schemas/StdioTransport'
        - $ref: '#/components/schemas/StreamableHttpTransport'
        - $ref: '#/components/schemas/SseTransport'
      description: Transport protocol configuration for local/package context

    RemoteTransport:
      allOf:
        - anyOf:
            - $ref: '#/components/schemas/StreamableHttpTransport'
            - $ref: '#/components/schemas/SseTransport'
        - type: object
          properties:
            variables:
              type: object
              description: "Configuration variables that can be referenced in URL template {curly_braces}. The key is the variable name, and the value defines the variable properties."
              additionalProperties:
                $ref: '#/components/schemas/Input'
      description: Transport protocol configuration for remote context - extends StreamableHttpTransport or SseTransport with variables

    Icon:
      type: object
      description: An optionally-sized icon that can be displayed in a user interface.
      required:
        - src
      properties:
        src:
          type: string
          format: uri
          description: "A standard URI pointing to an icon resource. Must be an HTTPS URL. Consumers SHOULD take steps to ensure URLs serving icons are from the same domain as the server or a trusted domain. Consumers SHOULD take appropriate precautions when consuming SVGs as they can contain executable JavaScript."
          example: "https://example.com/icon.png"
          maxLength: 255
        mimeType:
          type: string
          description: "Optional MIME type override if the source MIME type is missing or generic. Must be one of: image/png, image/jpeg, image/jpg, image/svg+xml, image/webp."
          enum: [image/png, image/jpeg, image/jpg, image/svg+xml, image/webp]
          example: "image/png"
        sizes:
          type: array
          description: "Optional array of strings that specify sizes at which the icon can be used. Each string should be in WxH format (e.g., '48x48', '96x96') or 'any' for scalable formats like SVG. If not provided, the client should assume that the icon can be used at any size."
          items:
            type: string
            pattern: "^(\\\\d+x\\\\d+|any)$"
          examples:
            - ["48x48", "96x96"]
            - ["any"]
        theme:
          type: string
          description: "Optional specifier for the theme this icon is designed for. 'light' indicates the icon is designed to be used with a light background, and 'dark' indicates the icon is designed to be used with a dark background. If not provided, the client should assume the icon can be used with any theme."
          enum: [light, dark]

    ServerDetail:
      description: Schema for a static representation of an MCP server. Used in various contexts related to discovery, installation, and configuration.
      type: object
      required:
        - name
        - description
        - version
      properties:
        name:
          type: string
          description: "Server name in reverse-DNS format. Must contain exactly one forward slash separating namespace from server name."
          example: "io.github.user/weather"
          minLength: 3
          maxLength: 200
          pattern: "^[a-zA-Z0-9.-]+/[a-zA-Z0-9._-]+$"
        description:
          type: string
          description: "Clear human-readable explanation of server functionality. Should focus on capabilities, not implementation details."
          example: "MCP server providing weather data and forecasts via OpenWeatherMap API"
          minLength: 1
          maxLength: 100
        title:
          type: string
          description: "Optional human-readable title or display name for the MCP server. MCP subregistries or clients MAY choose to use this for display purposes."
          example: "Weather API"
          minLength: 1
          maxLength: 100
        repository:
          $ref: '#/components/schemas/Repository'
          description: "Optional repository metadata for the MCP server source code. Recommended for transparency and security inspection."
        version:
          type: string
          example: "1.0.2"
          description: "Version string for this server. SHOULD follow semantic versioning (e.g., '1.0.2', '2.1.0-alpha'). Equivalent of Implementation.version in MCP specification. Non-semantic versions are allowed but may not sort predictably. Version ranges are rejected (e.g., '^1.2.3', '~1.2.3', '>=1.2.3', '1.x', '1.*')."
          maxLength: 255
        websiteUrl:
          type: string
          format: uri
          description: "Optional URL to the server's homepage, documentation, or project website. This provides a central link for users to learn more about the server. Particularly useful when the server has custom installation instructions or setup requirements."
          example: "https://modelcontextprotocol.io/examples"
        icons:
          type: array
          description: "Optional set of sized icons that the client can display in a user interface. Clients that support rendering icons MUST support at least the following MIME types: image/png and image/jpeg (safe, universal compatibility). Clients SHOULD also support: image/svg+xml (scalable but requires security precautions) and image/webp (modern, efficient format)."
          items:
            $ref: '#/components/schemas/Icon'
        $schema:
          type: string
          format: uri
          description: JSON Schema URI for this server.json format
          example: "https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json"
        packages:
          type: array
          items:
            $ref: '#/components/schemas/Package'
        remotes:
          type: array
          items:
            $ref: '#/components/schemas/RemoteTransport'
        _meta:
          type: object
          description: "Extension metadata using reverse DNS namespacing for vendor-specific data"
          properties:
            ai.biocontext/registry:
              $ref: '#/components/schemas/BioContextServerMeta'
            io.modelcontextprotocol.registry/publisher-provided:
              type: object
              description: "Publisher-provided metadata for downstream registries"
              additionalProperties: true
              example:
                tool: "publisher-cli"
                version: "1.2.3"
                buildInfo:
                  commit: "abc123def456"
                  timestamp: "2023-12-01T10:30:00Z"
                  pipelineId: "build-789"

    ServerResponse:
      description: API response format with separated server data and registry metadata
      type: object
      required:
        - server
      properties:
        server:
          $ref: '#/components/schemas/ServerDetail'
        _meta:
          type: object
          description: Registry-managed metadata
          properties:
            ai.biocontext/registry:
              $ref: '#/components/schemas/BioContextResponseMeta'
            io.modelcontextprotocol.registry/official:
              type: object
              description: Official MCP registry metadata
              properties:
                status:
                  type: string
                  enum: ["active", "deprecated", "deleted"]
                  description: Server lifecycle status
                  example: "active"
                statusMessage:
                  type: string
                  description: Optional message explaining the status (e.g., deprecation reason)
                  example: "Please upgrade to version 2.0.0"
                  maxLength: 500
                statusChangedAt:
                  type: string
                  format: date-time
                  description: Timestamp when the server status was last updated
                  example: "2023-12-01T10:30:00Z"
                publishedAt:
                  type: string
                  format: date-time
                  description: Timestamp when the server was first published to the registry
                  example: "2023-12-01T10:30:00Z"
                updatedAt:
                  type: string
                  format: date-time
                  description: Timestamp when the server entry was last updated
                  example: "2023-12-01T11:00:00Z"
                isLatest:
                  type: boolean
                  description: Whether this is the latest version of the server. Deprecation does not, by itself, remove this flag; check status separately to determine whether the version is active.
                  example: true
              additionalProperties: false
          additionalProperties: true
`
