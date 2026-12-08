import ChatDemo from "@/components/chat/chat-demo"
import { DEMO_SCENARIOS } from "@/components/chat/chat-examples"
import NoSsr from "@/components/no-ssr"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

export const metadata: Metadata = {
  title: "Chat demo",
  robots: { index: false, follow: false },
}

const isDemoEnabled = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_TEST_MODE === "true"

type DemoSearchParams = Promise<{ [key: string]: string | string[] | undefined }>

export default function ChatDemoPage({ searchParams }: { searchParams: DemoSearchParams }) {
  if (!isDemoEnabled) notFound()

  return (
    <Suspense fallback={null}>
      <ChatDemoContent searchParams={searchParams} />
    </Suspense>
  )
}

async function ChatDemoContent({ searchParams }: { searchParams: DemoSearchParams }) {
  const { scenario } = await searchParams
  const selected = DEMO_SCENARIOS.find((name) => name === scenario) ?? "tools"

  return (
    <NoSsr>
      <ChatDemo key={selected} scenario={selected} />
    </NoSsr>
  )
}
