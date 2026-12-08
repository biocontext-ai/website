import { buildLlmsTxt } from "@/app/llms.txt/content"
import { getSiteBaseUrl } from "@/lib/registry-serverjson"

export function GET() {
  return new Response(buildLlmsTxt(getSiteBaseUrl()), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  })
}
