import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Code, Wrench } from "lucide-react"

interface McpTool {
  id: string
  name: string
  description: string | null
  inputSchema: string | null
  lastChecked: Date
  createdAt: Date
  updatedAt: Date
  mcpServerId: string
}

interface McpToolsDisplayProps {
  tools: McpTool[]
  serverName: string
}

export function McpToolsDisplay({ tools, serverName }: McpToolsDisplayProps) {
  if (!tools || tools.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl" asChild>
            <h2>
              <Wrench className="size-5" aria-hidden />
              Tools
            </h2>
          </CardTitle>
          <CardDescription>No tools available for this MCP server.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(date))
  }

  const parseInputSchema = (schemaString: string | null) => {
    if (!schemaString) return null

    try {
      return JSON.parse(schemaString)
    } catch {
      return null
    }
  }

  const formatSchemaType = (schema: any): string => {
    if (!schema || typeof schema !== "object") return "unknown"

    if (schema.type) {
      return schema.type
    }

    if (schema.properties) {
      return "object"
    }

    return "unknown"
  }

  const getSchemaProperties = (
    schema: any,
  ): Array<{ name: string; type: string; description?: string; required?: boolean }> => {
    if (!schema || !schema.properties) return []

    const required = schema.required || []

    return Object.entries(schema.properties).map(([name, prop]: [string, any]) => ({
      name,
      type: prop.type || "unknown",
      description: prop.description,
      required: required.includes(name),
    }))
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl" asChild>
          <h2>
            <Wrench className="size-5" aria-hidden />
            Tools
            <Badge variant="secondary" className="tabular-nums">
              {tools.length}
            </Badge>
          </h2>
        </CardTitle>
        <CardDescription>
          Available tools for {serverName}. Last updated {formatDate(tools[0]?.lastChecked || new Date())}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Accordion type="single" collapsible className="w-full">
          {tools.map((tool, index) => {
            const inputSchema = parseInputSchema(tool.inputSchema)
            const schemaProperties = getSchemaProperties(inputSchema)

            return (
              <AccordionItem key={tool.id} value={`tool-${index}`}>
                <AccordionTrigger className="min-w-0 hover:no-underline">
                  <div className="flex min-w-0 flex-1 flex-col gap-2 overflow-hidden pr-4 text-left lg:flex-row lg:items-center">
                    <Code className="text-muted-foreground hidden h-4 w-4 shrink-0 lg:block" />
                    <div className="min-w-0 shrink-0 truncate font-medium">{tool.name}</div>
                    {tool.description && (
                      <div className="text-muted-foreground min-w-0 flex-1 truncate text-sm">
                        {tool.description.length > 60 ? `${tool.description.substring(0, 60)}...` : tool.description}
                      </div>
                    )}
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pt-4">
                  <div className="space-y-4">
                    {tool.description && (
                      <div>
                        <h4 className="mb-1 text-sm font-medium">Description</h4>
                        <p className="text-muted-foreground text-sm">{tool.description}</p>
                      </div>
                    )}

                    {inputSchema && (
                      <div>
                        <h4 className="mb-2 text-sm font-medium">Input Parameters</h4>
                        {schemaProperties.length > 0 ? (
                          <div className="space-y-2">
                            {schemaProperties.map((prop) => (
                              <div key={prop.name} className="bg-muted/50 rounded-md border p-3">
                                <div className="mb-1 flex items-center gap-2">
                                  <code className="bg-muted rounded px-1 py-0.5 font-mono text-sm">{prop.name}</code>
                                  <Badge variant="outline" className="text-xs">
                                    {prop.type}
                                  </Badge>
                                  {prop.required && (
                                    <Badge variant="destructive" className="text-xs">
                                      required
                                    </Badge>
                                  )}
                                </div>
                                {prop.description && (
                                  <p className="text-muted-foreground mt-1 text-xs">{prop.description}</p>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-muted-foreground text-sm">
                            Schema type: <Badge variant="outline">{formatSchemaType(inputSchema)}</Badge>
                          </div>
                        )}
                      </div>
                    )}

                    {!inputSchema && (
                      <div className="text-muted-foreground text-sm">No input schema available for this tool.</div>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
      </CardContent>
    </Card>
  )
}
