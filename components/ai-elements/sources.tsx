"use client"

import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ai-elements/trace"
import { BookOpenIcon, ExternalLinkIcon } from "lucide-react"

export interface SourceItem {
  id: string
  url: string
  title?: string
}

const getHostname = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}

function Sources({ sources }: { sources: SourceItem[] }) {
  if (sources.length === 0) return null
  return (
    <Trace data-slot="sources">
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon>
              <BookOpenIcon />
            </TraceIcon>
            <TraceTitle>
              Used {sources.length} {sources.length === 1 ? "source" : "sources"}
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <ul className="flex flex-col gap-1.5">
            {sources.map((source) => (
              <li key={source.id} className="min-w-0">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-primary inline-flex max-w-full items-center gap-1.5 text-sm hover:underline"
                >
                  <span className="truncate">{source.title || getHostname(source.url)}</span>
                  <ExternalLinkIcon className="size-3 shrink-0" aria-hidden="true" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}

export { Sources }
