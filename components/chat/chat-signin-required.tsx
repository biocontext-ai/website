import { EXAMPLE_PROMPTS } from "@/components/chat/chat-examples"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { LockIcon, SparklesIcon } from "lucide-react"
import Link from "next/link"

export default function ChatSignInRequired() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-12">
      <Card>
        <CardHeader className="text-center">
          <div className="bg-primary/10 mx-auto mb-4 flex size-12 items-center justify-center rounded-full">
            <LockIcon className="text-primary size-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl" asChild>
            <h1>Sign in to use BioContextAI Chat</h1>
          </CardTitle>
          <CardDescription className="text-center">
            The chat answers biomedical research questions with live data from databases such as STRING, Ensembl,
            Reactome and UniProt. To use it, you need an account here and your own API key from Google, Anthropic,
            OpenAI or Groq.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Button asChild className="w-full">
            <Link href="/signin?callbackUrl=/chat">Sign in to continue</Link>
          </Button>
          <section aria-labelledby="chat-preview-heading" className="space-y-2">
            <h2 id="chat-preview-heading" className="flex items-center gap-2 text-sm font-medium">
              <SparklesIcon className="text-muted-foreground size-4" aria-hidden="true" />
              Questions you can ask
            </h2>
            <ul className="space-y-2">
              {EXAMPLE_PROMPTS.slice(0, 4).map(({ source, prompt }) => (
                <li key={prompt} className="rounded-md border px-3 py-2 text-sm">
                  <span className="text-muted-foreground block text-xs font-medium">{source}</span>
                  {prompt}
                </li>
              ))}
            </ul>
          </section>
        </CardContent>
      </Card>
    </div>
  )
}
