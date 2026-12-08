import { expect, test, type APIRequestContext } from "@playwright/test"
import { Pool } from "pg"
import { STORAGE_STATE_PATH, TEST_USER } from "./global-setup"

const BLOCKED_USER = { email: "blocked-test@example.com", password: "blocked-password", name: "Blocked Test User" }

async function withDatabase<T>(run: (pool: Pool) => Promise<T>): Promise<T> {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 })
  try {
    return await run(pool)
  } finally {
    await pool.end()
  }
}

async function readUser(email: string): Promise<{ role: string; status: string } | undefined> {
  return withDatabase(async (pool) => {
    const result = await pool.query<{ role: string; status: string }>(
      'SELECT role::text AS role, status::text AS status FROM "User" WHERE email = $1',
      [email],
    )
    return result.rows[0]
  })
}

async function postAuth(request: APIRequestContext, path: string, data: Record<string, unknown>) {
  return request.post(path, { data, headers: { origin: test.info().project.use.baseURL ?? "" } })
}

test.describe("Authentication Flow", () => {
  test("should handle auth pages correctly", async ({ page }) => {
    // Test sign-in page
    await page.goto("/signin")
    await expect(page.locator("body")).toBeVisible()

    // Should show sign-in form or providers
    const signInForm = page.locator('form, button:has-text("Sign"), button:has-text("Login")').first()
    if ((await signInForm.count()) > 0) {
      await expect(signInForm).toBeVisible()
    }
  })

  test("should handle protected routes", async ({ page }) => {
    // Test that protected routes redirect to sign-in or show appropriate message
    const protectedRoutes = ["/chat", "/collection"]

    for (const route of protectedRoutes) {
      await page.goto(route)
      await page.waitForLoadState("networkidle")

      // Should either show sign-in requirement or allow access
      await expect(page.locator("body")).toBeVisible()

      // Should not show unhandled auth errors
      const unhandledErrors = page.locator("text=Unauthorized, text=Access denied")
      const errorCount = await unhandledErrors.count()
      expect(errorCount).toBeLessThan(1)
    }
  })

  test("Basic auth - credentials login and user name display", async ({ page, browser }) => {
    // Skip test if not in development environment or password not provided
    if (process.env.NODE_ENV === "production") {
      test.skip(true, "Test only runs in test and development environment")
    }

    const testPassword = process.env.TEST_PASSWORD || "password"

    await test.step("should login with credentials", async () => {
      await page.goto("/signin")
      await page.waitForLoadState("networkidle")

      // Check if credentials form is visible (only in development)
      const passwordField = page.locator('input[type="password"]').first()
      expect((await passwordField.count()) > 0).toBeTruthy()

      await passwordField.fill(testPassword)
      await page.getByRole("button", { name: "Sign In with Test Credentials" }).click()

      // Wait for redirect to home page
      await page.waitForURL("/")

      // Also check in the dropdown menu
      const userButton = page.locator('button[class*="rounded-full"]').first()
      await userButton.click()

      // Check user name and email in dropdown
      await expect(page.locator('p:has-text("Test User")')).toBeVisible()
      await expect(page.locator('p:has-text("test@example.com")')).toBeVisible()

      // Close dropdown
      await page.keyboard.press("Escape")
    })
  })

  test.describe("better-auth hardening", () => {
    test.skip(process.env.NEXT_PUBLIC_TEST_MODE !== "true", "Needs test mode (email and password sign-in)")

    test.describe("signed in", () => {
      test.use({ storageState: STORAGE_STATE_PATH })

      test("account-changing and token endpoints are disabled", async ({ request }) => {
        const before = await readUser(TEST_USER.email)
        expect(before?.role).toBe("USER")

        const updateUser = await postAuth(request, "/auth/update-user", {
          name: "BioContextAI Team",
          role: "ADMIN",
          status: "BLOCKED",
        })
        expect(updateUser.status()).toBe(404)

        for (const path of ["/auth/get-access-token", "/auth/refresh-token", "/auth/link-social"]) {
          const response = await postAuth(request, path, { providerId: "github" })
          expect(response.status(), path).toBe(404)
        }
        for (const path of ["/auth/account-info", "/auth/list-accounts", "/auth/list-sessions"]) {
          const response = await request.get(path)
          expect(response.status(), path).toBe(404)
        }

        const after = await readUser(TEST_USER.email)
        expect(after).toEqual({ role: "USER", status: "ACTIVE" })

        const session = await request.get("/auth/get-session")
        expect(session.ok()).toBeTruthy()
        const body = (await session.json()) as { user?: { name?: string; role?: string } }
        expect(body.user?.role).toBe("USER")
        expect(body.user?.name).toBe(TEST_USER.name)
      })

      test("session endpoint does not expose OAuth tokens or status", async ({ request }) => {
        const session = await request.get("/auth/get-session?disableCookieCache=true")
        const text = await session.text()
        expect(text).toContain(TEST_USER.email)
        expect(text).not.toMatch(/accessToken|refreshToken|idToken|"status"/)
      })
    })

    test("blocked users cannot sign in", async ({ request }) => {
      const signUp = await postAuth(request, "/auth/sign-up/email", BLOCKED_USER)
      expect([200, 403, 422]).toContain(signUp.status())

      await withDatabase((pool) =>
        pool.query("UPDATE \"User\" SET status = 'BLOCKED' WHERE email = $1", [BLOCKED_USER.email]),
      )

      const signIn = await postAuth(request, "/auth/sign-in/email", {
        email: BLOCKED_USER.email,
        password: BLOCKED_USER.password,
      })
      expect(signIn.status()).toBe(403)
      expect(((await signIn.json()) as { code?: string }).code).toBe("USER_BLOCKED")
    })
  })
})
