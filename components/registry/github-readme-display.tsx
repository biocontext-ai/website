import Markdown from "@/components/markdown"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Clock, FileText } from "lucide-react"

interface GitHubReadmeProps {
  readmeData?: {
    content: string
    encoding: string
    sha: string | null
    lastChecked: Date
  } | null
  repositoryUrl: string
  isLoading?: boolean
}

// Helper function to decode base64 content
function decodeReadmeContent(content: string, encoding: string): string {
  try {
    if (encoding === "base64") {
      // Use proper UTF-8 decoding instead of atob()
      const binaryString = atob(content)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      const decoded = new TextDecoder("utf-8").decode(bytes)

      return decoded
    }
    return content
  } catch (error) {
    console.error("Error decoding README content:", error)
    return "Error decoding README content"
  }
}

const MAX_README_CHARS = 100_000

function truncateReadme(content: string): { content: string; isTruncated: boolean } {
  if (content.length <= MAX_README_CHARS) return { content, isTruncated: false }
  const cut = content.lastIndexOf("\n", MAX_README_CHARS)
  return { content: content.slice(0, cut > 0 ? cut : MAX_README_CHARS), isTruncated: true }
}

// Format date for display
function formatLastChecked(date: Date): string {
  try {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return "Unknown"
  }
}

export function GitHubReadmeDisplay({ readmeData, repositoryUrl, isLoading = false }: GitHubReadmeProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2" asChild>
            <h2>
              <FileText className="h-5 w-5" />
              README
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    )
  }

  if (!readmeData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2" asChild>
            <h2>
              <FileText className="h-5 w-5" />
              README
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">README not available for this repository.</p>
        </CardContent>
      </Card>
    )
  }

  const decodedContent = decodeReadmeContent(readmeData.content, readmeData.encoding)
  const { content, isTruncated } = truncateReadme(decodedContent)

  return (
    <Card>
      <CardHeader className="flex flex-col gap-1.5 space-y-0 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="flex items-center gap-2 text-xl" asChild>
          <h2>
            <FileText className="size-5" aria-hidden />
            README
          </h2>
        </CardTitle>
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <Clock className="size-3.5" aria-hidden />
          Fetched {formatLastChecked(readmeData.lastChecked)}
        </p>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground mb-6 border-l-2 pl-3 text-xs leading-relaxed">
          This README was copied automatically from the repository and may be out of date. It is shown for information
          purposes for scientific research only and remains the property of the repository owner.
        </p>
        <div className="prose prose-sm dark:prose-invert prose-headings:scroll-mt-24 prose-img:inline-block [&_h5]:text-foreground [&_h6]:text-muted-foreground prose-pre:max-w-full max-w-none [&_a]:wrap-anywhere [&_h5]:mt-5 [&_h5]:mb-2 [&_h5]:font-semibold [&_h6]:mt-4 [&_h6]:mb-2 [&_h6]:font-semibold">
          <Markdown repositoryUrl={repositoryUrl} headingOffset={2}>
            {content}
          </Markdown>
        </div>
        {isTruncated && (
          <p className="text-muted-foreground mt-6 border-t pt-4 text-sm">
            This README is too long to show in full.{" "}
            <a
              href={repositoryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary font-medium underline-offset-4 hover:underline"
            >
              Read the rest on GitHub
            </a>
            .
          </p>
        )}
      </CardContent>
    </Card>
  )
}
