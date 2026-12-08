import "server-only"

import { publicOnlyLookup } from "@/lib/network-guard"
import { Agent, fetch as undiciFetch } from "undici"

const publicOnlyAgent = new Agent({ connect: { lookup: publicOnlyLookup } })

type UndiciInput = Parameters<typeof undiciFetch>[0]
type UndiciInit = NonNullable<Parameters<typeof undiciFetch>[1]>

export async function mcpFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await undiciFetch(input as UndiciInput, {
    ...(init as UndiciInit),
    dispatcher: publicOnlyAgent,
    redirect: "error",
  })
  return response as unknown as Response
}
