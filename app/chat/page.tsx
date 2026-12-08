import { auth } from "@/auth"
import Chat from "@/components/chat/chat"
import ChatSignInRequired from "@/components/chat/chat-signin-required"
import ChatWithImport from "@/components/chat/chat-with-import"
import NoSsr from "@/components/no-ssr"
import type { Metadata } from "next"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: "Chat",
  description:
    "Try BioContextAI's proof-of-concept chatbot with integrated biomedical MCP servers. Access protein interactions, gene data, antibody information, and more through natural conversation.",
  keywords: [
    "BioContextAI chat",
    "biomedical chatbot",
    "MCP chat",
    "AI assistant",
    "biomedical AI",
    "research chat",
    "protein data",
    "gene information",
    "conversational AI",
  ],
  openGraph: {
    title: "Chat | BioContextAI",
    description: "Interactive chatbot with biomedical MCP servers for research and data exploration",
    type: "website",
  },
}

type ChatSearchParams = Promise<{ [key: string]: string | string[] | undefined }>

export default function ChatHome({ searchParams }: { searchParams: ChatSearchParams }) {
  return (
    <Suspense fallback={null}>
      <ChatContent searchParams={searchParams} />
    </Suspense>
  )
}

async function ChatContent({ searchParams }: { searchParams: ChatSearchParams }) {
  const session = await auth()

  if (!session?.user) {
    return <ChatSignInRequired />
  }

  const params = await searchParams
  const mcpImport = params.mcpImport === "1"
  const mcpName = typeof params.mcpName === "string" ? params.mcpName : undefined
  const mcpUrl = typeof params.mcpUrl === "string" ? params.mcpUrl : undefined

  return (
    <NoSsr>
      {mcpImport && mcpName && mcpUrl ? (
        <ChatWithImport name={session.user.name ?? undefined} mcpName={mcpName} mcpUrl={mcpUrl} />
      ) : (
        <Chat name={session.user.name ?? undefined} />
      )}
    </NoSsr>
  )
}
