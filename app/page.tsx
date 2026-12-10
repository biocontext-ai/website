import GitHub from "@/components/icons/github"
import Zulip from "@/components/icons/zulip"
import Logo from "@/components/logo"
import { Button } from "@/components/ui/button"
import { PUBLICATION_URL } from "@/lib/publication"
import { getRegistryMetrics } from "@/lib/registry"
import {
  ArrowRight,
  ArrowUpRight,
  CircleCheck,
  CirclePlus,
  Database,
  Hammer,
  MessageSquare,
  MessageSquareText,
  PlugZap,
  Search,
  SendHorizontal,
  Wrench,
} from "lucide-react"
import type { Metadata } from "next"
import { cacheLife, cacheTag } from "next/cache"
import Link from "next/link"
import { connection } from "next/server"
import { Suspense, type ReactNode } from "react"

export const metadata: Metadata = {
  title: { absolute: "BioContextAI - Biomedical Model Context Protocol for Agentic AI" },
  description:
    "Connect agentic AI with biomedical resources using the Model Context Protocol. Discover, contribute, and use FAIR biomedical MCP servers for research and healthcare applications.",
  keywords: [
    "BioContextAI",
    "MCP",
    "Model Context Protocol",
    "biomedical AI",
    "agentic systems",
    "healthcare AI",
    "biomedical research",
    "FAIR principles",
    "bioinformatics",
    "computational biology",
    "research software",
    "AI tools",
    "MCP servers",
    "biomedical data integration",
  ],
  openGraph: {
    title: "BioContextAI - Biomedical Model Context Protocol for Agentic AI",
    description:
      "Connect agentic AI with biomedical resources using the Model Context Protocol. Discover and contribute FAIR biomedical MCP servers.",
    type: "website",
    url: "https://biocontext.ai",
    siteName: "BioContextAI",
  },
  twitter: {
    card: "summary_large_image",
    title: "BioContextAI - Biomedical Model Context Protocol for Agentic AI",
    description: "Connect agentic AI with biomedical resources using the Model Context Protocol",
  },
}

const STEPS = [
  {
    icon: Search,
    title: "Find a server",
    text: "Search the registry by topic, such as proteins, pathways or literature. Each entry lists the server's tools and shows how to install it.",
  },
  {
    icon: PlugZap,
    title: "Connect it to your assistant",
    text: "Add the server to an MCP client such as Claude, VS Code or Grok Build. A remote server only needs its URL.",
  },
  {
    icon: MessageSquareText,
    title: "Ask your question",
    text: "Your assistant picks the tools it needs and answers with data from the original sources.",
  },
]

const KNOWLEDGEBASE_SOURCES = [
  "STRING",
  "Reactome",
  "Open Targets",
  "Europe PMC",
  "Human Protein Atlas",
  "PanglaoDB",
  "Antibody Registry",
]

interface CommunityLink {
  href: string
  title: string
  text: string
  icon: ReactNode
  external?: boolean
}

const COMMUNITY_LINKS: CommunityLink[] = [
  {
    href: "/registry/editor",
    title: "Add your server",
    text: "Submit an MCP server you maintain so that other researchers can find it.",
    icon: <CirclePlus className="size-5" />,
  },
  {
    href: "/docs/registry/template",
    title: "Start from the template",
    text: "Use our template if you want to build a new biomedical MCP server.",
    icon: <Hammer className="size-5" />,
  },
  {
    href: "https://scverse.zulipchat.com/#narrow/channel/518508",
    title: "Join the discussion on Zulip",
    text: "Ask questions and meet other people who build biomedical agents.",
    icon: <Zulip className="size-5" />,
    external: true,
  },
  {
    href: "https://github.com/biocontext-ai",
    title: "View on GitHub",
    text: "Read the code of the registry, this website and our own MCP servers.",
    icon: <GitHub className="size-5" />,
    external: true,
  },
]

async function getCachedRegistryMetrics() {
  "use cache"
  cacheLife("hours")
  cacheTag("registry:metrics")
  return getRegistryMetrics()
}

const STAT_LABELS = ["MCP servers", "Tools", "With install config", "Remote servers"]

function StatList({ values }: { values: (number | null)[] }) {
  return STAT_LABELS.map((label, index) => (
    <div key={label} className="flex flex-col-reverse gap-0.5">
      <dt className="text-muted-foreground text-xs sm:text-sm">{label}</dt>
      <dd className="text-foreground text-2xl font-semibold tracking-tight tabular-nums">
        {values[index] === null ? "–" : values[index].toLocaleString("en-US")}
      </dd>
    </div>
  ))
}

async function RegistryStats() {
  await connection()
  const metrics = await getCachedRegistryMetrics()
  return (
    <StatList
      values={[metrics.totalServers, metrics.totalTools, metrics.serversWithInstallation, metrics.remoteServers]}
    />
  )
}

export default function HomePage() {
  return (
    <div className="flex flex-col">
      <section>
        <div className="container mx-auto grid items-center gap-12 px-4 pt-12 pb-16 sm:px-6 md:pt-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pt-24 lg:pb-24">
          <div className="flex flex-col gap-6 lg:col-span-7">
            <div className="flex flex-col gap-4">
              <h1 className="text-foreground text-5xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
                BioContextAI
              </h1>
              <p className="text-foreground max-w-2xl text-xl font-medium tracking-tight text-balance sm:text-2xl">
                Biomedical Model Context Protocol servers for composable agentic systems
              </p>
            </div>

            <div className="text-muted-foreground flex max-w-2xl flex-col gap-3 text-base leading-relaxed sm:text-lg">
              <p>
                The Model Context Protocol (MCP) is an open standard that lets AI assistants use external tools and
                databases.
              </p>
              <p>
                BioContextAI collects MCP servers for biomedical research in one open registry. You can search it for a
                server that fits your question and connect that server to the assistant you already use. We described
                the project in a{" "}
                <a
                  href={PUBLICATION_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-foreground decoration-primary/40 hover:decoration-primary font-medium underline underline-offset-4 transition-colors"
                >
                  correspondence in Nature Biotechnology
                </a>
                .
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <Button asChild size="lg" className="h-11 px-6 text-base">
                <Link href="/registry">
                  <Database className="size-5" />
                  Browse the registry
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-6 text-base">
                <Link href="/chat">
                  <MessageSquare className="size-5" />
                  Try BioContextAI Chat
                </Link>
              </Button>
            </div>

            <p className="text-muted-foreground text-sm">
              Do you maintain an MCP server?{" "}
              <Link
                href="/registry/editor"
                className="text-foreground decoration-primary/40 hover:decoration-primary inline-flex items-center gap-1 font-medium underline underline-offset-4 transition-colors"
              >
                Add it to the registry
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </p>

            <dl className="mt-2 grid max-w-2xl grid-cols-2 gap-x-6 gap-y-5 border-t pt-6 sm:grid-cols-4">
              <Suspense fallback={<StatList values={[null, null, null, null]} />}>
                <RegistryStats />
              </Suspense>
            </dl>
          </div>

          <div className="lg:col-span-5">
            <ChatPreview />
          </div>
        </div>
      </section>

      <section aria-labelledby="how-it-works" className="bg-muted/40 border-y">
        <div className="container mx-auto px-4 py-16 sm:px-6 md:py-20 lg:px-8">
          <div className="flex max-w-2xl flex-col gap-3">
            <h2 id="how-it-works" className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              From a research question to an answer with sources
            </h2>
          </div>

          <ol className="mt-10 grid gap-4 md:grid-cols-3 md:gap-6">
            {STEPS.map((step) => (
              <li key={step.title} className="bg-card relative flex flex-col gap-4 rounded-xl border p-6 shadow-xs">
                <span className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-lg">
                  <step.icon className="size-5" aria-hidden />
                </span>
                <h3 className="text-lg font-semibold">{step.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{step.text}</p>
              </li>
            ))}
          </ol>

          <div className="bg-background mt-6 flex flex-col gap-4 rounded-xl border p-6 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-3">
              <p className="text-sm leading-relaxed">
                <span className="font-semibold">Not sure where to start?</span>{" "}
                <span className="text-muted-foreground">
                  Try the BioContextAI Knowledgebase MCP, our own server. It runs on your computer with a single command
                  and connects your assistant to these resources:
                </span>
              </p>
              <ul className="flex flex-wrap gap-2" aria-label="Resources in the BioContextAI Knowledgebase MCP">
                {KNOWLEDGEBASE_SOURCES.map((source) => (
                  <li key={source} className="bg-muted rounded-md px-2.5 py-1 text-xs font-medium">
                    {source}
                  </li>
                ))}
              </ul>
            </div>
            <Button asChild variant="ghost" className="w-fit shrink-0">
              <Link href="/docs/knowledgebase">
                About the Knowledgebase MCP
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="community">
        <div className="container mx-auto grid gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-12 lg:px-8">
          <div className="flex flex-col gap-4 lg:col-span-5">
            <h2 id="community" className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Built by the community
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              BioContextAI is an open-source project, not a company.
            </p>
            <p className="text-muted-foreground leading-relaxed">
              We describe the idea behind BioContextAI in our{" "}
              <a
                href={PUBLICATION_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-foreground decoration-primary/40 hover:decoration-primary font-medium underline underline-offset-4"
              >
                Correspondence in Nature Biotechnology
              </a>
              . If BioContextAI helps your research, please cite it.
            </p>
            <Link
              href="/docs"
              className="text-foreground decoration-primary/40 hover:decoration-primary inline-flex w-fit items-center gap-1 text-sm font-medium underline underline-offset-4"
            >
              Read the documentation
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>

          <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {COMMUNITY_LINKS.map((item) => (
              <li key={item.href}>
                <CommunityCard {...item} />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}

function CommunityCard({ href, title, text, icon, external }: CommunityLink) {
  const className =
    "group bg-card hover:border-primary/40 focus-visible:ring-ring flex h-full flex-col gap-3 rounded-xl border p-5 shadow-xs transition-[border-color,box-shadow] outline-hidden hover:shadow-md focus-visible:ring-[3px]"
  const content = (
    <>
      <div className="flex items-center justify-between">
        <span className="bg-muted text-foreground flex size-10 items-center justify-center rounded-lg">{icon}</span>
        {external ? (
          <ArrowUpRight
            className="text-muted-foreground group-hover:text-primary size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            aria-hidden
          />
        ) : (
          <ArrowRight
            className="text-muted-foreground group-hover:text-primary size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        )}
      </div>
      <div className="flex flex-col gap-1">
        <span className="font-semibold">
          {title}
          {external && <span className="sr-only"> (opens in a new tab)</span>}
        </span>
        <span className="text-muted-foreground text-sm leading-relaxed">{text}</span>
      </div>
    </>
  )

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
      </a>
    )
  }

  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  )
}

function ChatPreview() {
  return (
    <figure className="motion-safe:animate-fade-in-up relative mx-auto w-full max-w-md lg:max-w-none">
      <div aria-hidden className="bg-card overflow-hidden rounded-xl border shadow-sm">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <Logo className="size-5" aria-hidden />
            <span className="text-sm font-semibold">BioContextAI Chat</span>
          </div>
          <span className="text-muted-foreground bg-muted rounded-full px-2 py-0.5 text-[11px] font-medium">
            2 servers
          </span>
        </div>

        <div className="flex flex-col gap-4 p-4 text-sm">
          <div className="bg-primary text-primary-foreground ml-auto max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5">
            Which pathways is TP53 involved in? Please also find two recent reviews.
          </div>

          <div className="flex flex-col gap-1.5">
            <ToolCall source="Reactome" action="pathway search" />
            <ToolCall source="Europe PMC" action="literature search" />
          </div>

          <div className="bg-muted/60 flex max-w-[92%] flex-col gap-2.5 rounded-2xl rounded-bl-md px-4 py-3">
            <p className="leading-relaxed">
              TP53 takes part in several Reactome pathways, including the DNA damage response and the regulation of
              apoptosis. Here are two recent reviews from Europe PMC:
            </p>
            <div className="flex flex-col gap-1.5">
              <span className="bg-foreground/10 h-2 w-11/12 rounded-full" />
              <span className="bg-foreground/10 h-2 w-3/4 rounded-full" />
            </div>
          </div>
        </div>

        <div className="border-t p-3">
          <div className="bg-background text-muted-foreground flex items-center justify-between rounded-xl border px-3 py-2 text-sm">
            Ask about genes, proteins or diseases
            <span className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-lg">
              <SendHorizontal className="size-3.5" />
            </span>
          </div>
        </div>
      </div>
      <figcaption className="text-muted-foreground mt-3 text-center text-xs">
        Example: BioContextAI Chat looks up TP53 in Reactome and Europe PMC before it answers.
      </figcaption>
    </figure>
  )
}

function ToolCall({ source, action }: { source: string; action: string }) {
  return (
    <div className="bg-background text-muted-foreground flex w-fit items-center gap-2 rounded-lg border px-2.5 py-1.5 font-mono text-xs">
      <Wrench className="size-3.5" />
      <span className="text-foreground font-medium">{source}</span>
      <span>{action}</span>
      <CircleCheck className="text-primary size-3.5" />
    </div>
  )
}
