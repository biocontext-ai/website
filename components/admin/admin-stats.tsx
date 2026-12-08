"use client"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { McpServerStats, ModelUsageStats, PeriodStats, StatsResponse } from "@/types/api"
import { BarChart3, Brain, MessageSquare, Server, Users } from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"

function StatCard({
  title,
  value,
  description,
  icon: Icon,
}: {
  title: string
  value: number
  description: string
  icon: any
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="text-muted-foreground h-4 w-4" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value.toLocaleString()}</div>
        <p className="text-muted-foreground text-xs">{description}</p>
      </CardContent>
    </Card>
  )
}

function ModelUsageCard({ models }: { models: ModelUsageStats[] }) {
  if (models.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground text-center">No model usage recorded in this period</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Model Usage</CardTitle>
        <CardDescription>AI model usage by calls and tokens</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {models.map((model, index) => (
            <div key={index} className="bg-muted/30 flex items-center justify-between rounded-md px-4 py-3">
              <div className="flex items-center space-x-2">
                <Brain className="text-muted-foreground h-4 w-4" />
                <span className="font-medium">{model.modelName}</span>
              </div>
              <div className="flex items-center space-x-6">
                <div className="text-right">
                  <div className="text-sm font-semibold">{model.totalCalls.toLocaleString()}</div>
                  <div className="text-muted-foreground text-xs">calls</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold">{model.totalTokens.toLocaleString()}</div>
                  <div className="text-muted-foreground text-xs">tokens</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function McpServerAccordion({ servers }: { servers: McpServerStats[] }) {
  if (servers.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground text-center">No tool calls recorded in this period</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>MCP Servers & Tool Calls</CardTitle>
        <CardDescription>Click on each server to see detailed tool usage</CardDescription>
      </CardHeader>
      <CardContent>
        <Accordion type="single" collapsible className="w-full">
          {servers.map((server, index) => (
            <AccordionItem key={server.id} value={`server-${index}`}>
              <AccordionTrigger className="hover:no-underline">
                <div className="flex w-full items-center justify-between pr-4">
                  <div className="flex items-center space-x-2">
                    <Server className="text-muted-foreground h-4 w-4" />
                    <span className="font-medium">{server.name}</span>
                    <span className="text-muted-foreground text-xs">({server.identifier})</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-semibold">{server.totalCalls.toLocaleString()}</span>
                    <span className="text-muted-foreground text-xs">calls</span>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-2 pt-2">
                  {server.toolCalls.length === 0 ? (
                    <p className="text-muted-foreground pl-6 text-sm">No tool calls recorded</p>
                  ) : (
                    <div className="space-y-1">
                      {server.toolCalls.map((tool, toolIndex) => (
                        <div
                          key={toolIndex}
                          className="hover:bg-muted/50 flex items-center justify-between rounded-md px-6 py-2"
                        >
                          <span className="font-mono text-sm">{tool.toolName}</span>
                          <span className="text-sm font-medium">{tool.count.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </CardContent>
    </Card>
  )
}

function PeriodStatsView({ stats }: { stats: PeriodStats }) {
  const totalToolCalls = stats.mcpServers.reduce((sum, server) => sum + server.totalCalls, 0)

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Messages"
          value={stats.totalMessages}
          description="Chat messages sent"
          icon={MessageSquare}
        />
        <StatCard title="Unique Users" value={stats.totalUsers} description="Users who sent messages" icon={Users} />
        <StatCard title="Total Tool Calls" value={totalToolCalls} description="Tools executed" icon={BarChart3} />
        <StatCard
          title="Active MCP Servers"
          value={stats.mcpServers.length}
          description="Servers with tool calls"
          icon={Server}
        />
      </div>

      <ModelUsageCard models={stats.modelUsage} />

      <McpServerAccordion servers={stats.mcpServers} />
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardHeader className="space-y-0 pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="mb-2 h-8 w-16" />
              <Skeleton className="h-3 w-32" />
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="mt-2 h-4 w-64" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    </div>
  )
}

export default function AdminStats() {
  const [stats, setStats] = useState<StatsResponse | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchStats() {
      try {
        const response = await fetch("/api/admin/stats")
        if (!response.ok) {
          throw new Error("Failed to fetch statistics")
        }
        const data = await response.json()
        setStats(data)
      } catch (error) {
        console.error("Error fetching stats:", error)
        toast.error("Could not load the statistics")
      } finally {
        setLoading(false)
      }
    }

    void fetchStats()
  }, [])

  if (loading) {
    return <LoadingSkeleton />
  }

  if (!stats) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground text-center">Failed to load statistics</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Tabs defaultValue="7days" className="space-y-6">
      <TabsList className="grid w-full max-w-md grid-cols-3">
        <TabsTrigger value="7days">Last 7 Days</TabsTrigger>
        <TabsTrigger value="30days">Last 30 Days</TabsTrigger>
        <TabsTrigger value="365days">Last 365 Days</TabsTrigger>
      </TabsList>

      <TabsContent value="7days">
        <PeriodStatsView stats={stats.last7Days} />
      </TabsContent>

      <TabsContent value="30days">
        <PeriodStatsView stats={stats.last30Days} />
      </TabsContent>

      <TabsContent value="365days">
        <PeriodStatsView stats={stats.last365Days} />
      </TabsContent>
    </Tabs>
  )
}
