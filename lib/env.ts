import "server-only"
import { z } from "zod"

const emptyToUndefined = (value: unknown): unknown => (value === "" ? undefined : value)

const envSchema = z.object({
  // URL
  NEXT_PUBLIC_BASE_URL: z.string().url("NEXT_PUBLIC_BASE_URL must be a valid URL"),

  // Database
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid URL"),
  DATABASE_POOL_MAX: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).optional()),
  DATABASE_POOL_CONNECTION_TIMEOUT_MS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).optional()),
  DATABASE_POOL_IDLE_TIMEOUT_MS: z.preprocess(emptyToUndefined, z.coerce.number().int().min(0).optional()),

  // Reverse proxy: which forwarding headers carry the client IP (see lib/client-ip.ts)
  TRUST_PROXY_MODE: z.preprocess(emptyToUndefined, z.enum(["cloudflare", "proxy", "none"]).optional()),

  // Authentication
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  AUTH_DEBUG: z
    .string()
    .optional()
    .transform((val) => val === "true"),

  // OAuth Providers
  AUTH_GITHUB_ID: z.string().min(1, "GitHub OAuth client ID is required"),
  AUTH_GITHUB_SECRET: z.string().min(1, "GitHub OAuth secret is required"),
  AUTH_LINKEDIN_ID: z.string().min(1, "LinkedIn OAuth client ID is required"),
  AUTH_LINKEDIN_SECRET: z.string().min(1, "LinkedIn OAuth secret is required"),

  // External APIs
  GITHUB_TOKEN: z.string().min(1, "GitHub API token is required"),
  /** Optional; improves GitLab.com rate limits for README sync */
  GITLAB_TOKEN: z.preprocess(
    (value) => emptyToUndefined(typeof value === "string" ? value.trim() : value),
    z.string().optional(),
  ),

  // Bluesky (optional)
  BLUESKY_USERNAME: z.preprocess(emptyToUndefined, z.string().optional()),
  BLUESKY_PASSWORD: z.preprocess(emptyToUndefined, z.string().optional()),

  // Zulip (optional)
  ZULIP_USERNAME: z.preprocess(emptyToUndefined, z.email("ZULIP_USERNAME must be a valid email").optional()),
  ZULIP_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  ZULIP_REALM: z.preprocess(emptyToUndefined, z.url("ZULIP_REALM must be a valid URL").optional()),

  // Cron Jobs
  CRON_SECRET: z.string().min(16, "CRON_SECRET must be at least 16 characters"),

  // Optional
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  NEXT_PUBLIC_TEST_MODE: z.string().optional().default("false"),
})

export function validateEnvironment() {
  try {
    const env = envSchema.parse(process.env)
    return env
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error("Environment variable validation failed:")
      error.issues.forEach((err) => {
        console.error(`  - ${err.path.join(".")}: ${err.message}`)
      })

      if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
        throw new Error("Environment validation failed in production")
      } else {
        console.warn("Continuing in development mode despite validation errors")
        return process.env
      }
    }
    throw error
  }
}

export const env = validateEnvironment()

export type Environment = z.infer<typeof envSchema>
