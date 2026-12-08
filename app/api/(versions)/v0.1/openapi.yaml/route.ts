import { OPENAPI_V01_YAML } from "@/app/api/(versions)/v0.1/openapi-spec"
import { REGISTRY_CORS_HEADERS } from "@/lib/registry-serverjson"

export function GET() {
  return new Response(OPENAPI_V01_YAML, {
    headers: {
      ...REGISTRY_CORS_HEADERS,
      "Content-Type": "application/yaml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  })
}
