import { OPENAPI_V01_YAML } from "@/app/api/(versions)/v0.1/openapi-spec"
import { REGISTRY_CORS_HEADERS } from "@/lib/registry-serverjson"
import { NextResponse } from "next/server"
import yaml from "yaml"

export function GET() {
  return NextResponse.json(yaml.parse(OPENAPI_V01_YAML), {
    headers: {
      ...REGISTRY_CORS_HEADERS,
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  })
}
