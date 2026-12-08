import { AUTH_BASE_PATH, authServer } from "@/auth"
import { isMissingContentPath } from "@/lib/content-visibility"
import { getSessionCookie } from "better-auth/cookies"
import { NextResponse, type NextRequest } from "next/server"

const NOT_FOUND_REWRITE_PATH = "/__not-found"

function isDocumentRequest(request: NextRequest): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return false
  return !request.headers.has("rsc") && !request.headers.has("next-router-prefetch")
}

function isAuthEndpoint(pathname: string): boolean {
  return pathname === AUTH_BASE_PATH || pathname.startsWith(`${AUTH_BASE_PATH}/`)
}

async function readSession(request: NextRequest): Promise<{ userId?: string; setCookies: string[] }> {
  if (isAuthEndpoint(request.nextUrl.pathname) || !getSessionCookie(request)) return { setCookies: [] }
  try {
    const { headers, response } = await authServer.api.getSession({ headers: request.headers, returnHeaders: true })
    return { userId: response?.user.id, setCookies: headers.getSetCookie() }
  } catch (error) {
    console.error("Failed to read the session in the proxy:", error)
    return { setCookies: [] }
  }
}

export async function proxy(request: NextRequest): Promise<Response> {
  const { userId, setCookies } = await readSession(request)

  const response =
    isDocumentRequest(request) && (await isMissingContentPath(request.nextUrl.pathname, userId))
      ? NextResponse.rewrite(new URL(NOT_FOUND_REWRITE_PATH, request.url))
      : NextResponse.next()

  for (const cookie of setCookies) response.headers.append("set-cookie", cookie)
  return response
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
}
