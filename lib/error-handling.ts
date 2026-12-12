import { Prisma } from "@prisma/client"
import { NextResponse } from "next/server"
import { z } from "zod"

export interface ApiError {
  message: string
  code?: string
  details?: unknown
}

export class ApiException extends Error {
  constructor(
    public statusCode: number,
    public apiError: ApiError,
  ) {
    super(apiError.message)
    this.name = "ApiException"
  }
}

const isProduction = (): boolean => process.env.NODE_ENV === "production"

/**
 * Removes connection strings, keys, tokens and file paths from an error message before it is shown in development.
 */
function redactErrorMessage(message: string): string {
  return message
    .replace(/postgresql:\/\/[^\s]+/g, "[DATABASE_URL]")
    .replace(/Bearer\s+[a-zA-Z0-9_-]+/gi, "Bearer [REDACTED]")
    .replace(/api[_-]?key[:\s=]+[a-zA-Z0-9_-]+/gi, "api_key: [REDACTED]")
    .replace(/token[:\s=]+[a-zA-Z0-9_-]+/gi, "token: [REDACTED]")
    .replace(/[a-f0-9]{32,}/gi, "[KEY_REDACTED]")
    .replace(/\/[^\s]+\/(node_modules|lib|app|src)/g, "/[PATH]/$1")
}

function getPrismaStatusCode(error: unknown): number | null {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return null
  if (error.code === "P2025") return 404
  if (error.code === "P2002") return 409
  return null
}

export function createErrorResponse(error: unknown, defaultMessage = "Internal server error"): NextResponse {
  console.error("API Error:", error)

  if (error instanceof z.ZodError) {
    const details = isProduction()
      ? error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }))
      : error.issues
    return NextResponse.json({ error: "Validation error", details }, { status: 400 })
  }

  if (error instanceof ApiException) {
    return NextResponse.json(
      {
        error: error.apiError.message,
        code: error.apiError.code,
        ...(!isProduction() && { details: error.apiError.details }),
      },
      { status: error.statusCode },
    )
  }

  const message = !isProduction() && error instanceof Error ? redactErrorMessage(error.message) : defaultMessage
  return NextResponse.json(
    {
      error: message,
      ...(!isProduction() && { type: error instanceof Error ? error.name : typeof error }),
    },
    { status: getPrismaStatusCode(error) ?? 500 },
  )
}

export function createSuccessResponse(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status })
}
