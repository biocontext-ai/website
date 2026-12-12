import "server-only"

import type { Session } from "@/lib/auth-client"
import { getClientIp, UNKNOWN_CLIENT_IP } from "@/lib/client-ip"
import { env } from "@/lib/env"
import { prisma } from "@/lib/prisma"
import { readBodyWithLimit, RequestBodyTooLargeError } from "@/lib/request-body"
import { UserRole, UserStatus } from "@prisma/client"
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { APIError } from "better-auth/api"
import { nextCookies } from "better-auth/next-js"
import { headers } from "next/headers"
import { cache } from "react"

export const AUTH_BASE_PATH = "/auth"
export const CLIENT_IP_HEADER = "x-biocontext-client-ip"

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30
const SESSION_UPDATE_AGE_SECONDS = 60 * 60 * 24
const MAX_AUTH_BODY_BYTES = 64 * 1024
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "::1"])

const DISABLED_AUTH_PATHS = [
  "/update-user",
  "/update-session",
  "/get-access-token",
  "/refresh-token",
  "/account-info",
  "/link-social",
  "/unlink-account",
  "/list-accounts",
  "/list-sessions",
  "/revoke-session",
  "/revoke-sessions",
  "/revoke-other-sessions",
  "/change-email",
  "/change-password",
  "/set-password",
  "/verify-password",
  "/delete-user",
  "/delete-user/callback",
  "/request-password-reset",
  "/reset-password",
  "/send-verification-email",
  "/verify-email",
]

function isLocalBaseUrl(value: string | undefined): boolean {
  if (!value) return false
  try {
    return LOCAL_HOSTNAMES.has(new URL(value).hostname)
  } catch {
    return false
  }
}

function isTestModeEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_TEST_MODE !== "true") return false

  if (!isLocalBaseUrl(process.env.NEXT_PUBLIC_BASE_URL)) {
    throw new Error(
      "CRITICAL SECURITY ERROR: Test mode authentication is enabled for a non-local base URL. " +
        "This would allow anyone to sign up and sign in with a password. " +
        "Test mode needs NEXT_PUBLIC_BASE_URL on localhost, 127.0.0.1 or ::1; set NEXT_PUBLIC_TEST_MODE=false otherwise.",
    )
  }

  console.warn("Test mode authentication (email and password) is enabled. Never use this in production.")
  return true
}

const isTestMode = isTestModeEnabled()

export const authServer = betterAuth({
  appName: "BioContextAI",
  baseURL: env.NEXT_PUBLIC_BASE_URL,
  basePath: AUTH_BASE_PATH,
  disabledPaths: DISABLED_AUTH_PATHS,
  secret: env.AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  telemetry: { enabled: false },
  logger: { level: process.env.AUTH_DEBUG === "true" ? "debug" : "warn" },
  socialProviders: {
    github: {
      clientId: env.AUTH_GITHUB_ID ?? "",
      clientSecret: env.AUTH_GITHUB_SECRET ?? "",
    },
    linkedin: {
      clientId: env.AUTH_LINKEDIN_ID ?? "",
      clientSecret: env.AUTH_LINKEDIN_SECRET ?? "",
    },
  },
  emailAndPassword: { enabled: isTestMode },
  rateLimit: { enabled: !isTestMode && process.env.NODE_ENV === "production" },
  user: {
    additionalFields: {
      role: { type: "string", required: false, input: false },
      status: { type: "string", required: false, input: false, returned: false },
    },
  },
  session: {
    expiresIn: SESSION_MAX_AGE_SECONDS,
    updateAge: SESSION_UPDATE_AGE_SECONDS,
    cookieCache: { enabled: false },
  },
  account: {
    encryptOAuthTokens: true,
    accountLinking: { enabled: true },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({ where: { id: session.userId }, select: { status: true } })
          if (!user || user.status === UserStatus.BLOCKED) {
            throw new APIError("FORBIDDEN", { code: "USER_BLOCKED", message: "This account has been blocked." })
          }
        },
      },
    },
  },
  advanced: {
    ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
  },
  onAPIError: { errorURL: "/signin" },
  plugins: [nextCookies()],
})

export async function handleAuthRequest(request: Request): Promise<Response> {
  const forwardedHeaders = new Headers(request.headers)
  forwardedHeaders.delete(CLIENT_IP_HEADER)
  const clientIp = getClientIp(request.headers)
  if (clientIp !== UNKNOWN_CLIENT_IP) forwardedHeaders.set(CLIENT_IP_HEADER, clientIp)

  const hasBody = request.method !== "GET" && request.method !== "HEAD"
  let body: Uint8Array<ArrayBuffer> | undefined
  if (hasBody) {
    try {
      body = await readBodyWithLimit(request, MAX_AUTH_BODY_BYTES)
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return Response.json({ message: "Request body too large" }, { status: 413 })
      }
      throw error
    }
  }
  const forwarded = new Request(request.url, {
    method: request.method,
    headers: forwardedHeaders,
    body,
    signal: request.signal,
  })
  return authServer.handler(forwarded)
}

function toUserRole(value: unknown): UserRole {
  return value === UserRole.ADMIN ? UserRole.ADMIN : UserRole.USER
}

export const auth = cache(async (): Promise<Session | null> => {
  const result = await authServer.api.getSession({
    headers: await headers(),
    query: { disableRefresh: true },
  })
  if (!result) return null

  return {
    user: {
      id: result.user.id,
      name: result.user.name ?? null,
      email: result.user.email,
      image: result.user.image ?? null,
      role: toUserRole(result.user.role),
    },
    expires: new Date(result.session.expiresAt).toISOString(),
  }
})
