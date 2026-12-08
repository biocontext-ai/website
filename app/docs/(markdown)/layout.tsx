import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "Learn how to use BioContextAI, contribute MCP servers, integrate biomedical tools, and build agentic AI systems for research and healthcare.",
  keywords: [
    "BioContextAI documentation",
    "MCP tutorial",
    "biomedical MCP",
    "AI research tools",
    "MCP server development",
    "registry guide",
    "knowledgebase MCP",
  ],
  openGraph: {
    title: "Documentation | BioContextAI",
    description: "Complete guide to BioContextAI and biomedical MCP servers",
    type: "website",
  },
}

export default function DocsMarkdownLayout({ children }: { children: React.ReactNode }) {
  return <div className="docs prose w-full max-w-3xl min-w-0 [&_a]:wrap-anywhere">{children}</div>
}
