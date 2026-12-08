import { request, type FullConfig } from "@playwright/test"
import path from "node:path"

export const STORAGE_STATE_PATH = path.join(__dirname, "..", "test-results", ".auth", "user.json")

export const TEST_USER = {
  email: "test@example.com",
  password: process.env.TEST_PASSWORD || "password",
  name: "Test User",
  image: "https://avatars.githubusercontent.com/u/67470890?s=200&v=4",
}

export default async function globalSetup(config: FullConfig): Promise<void> {
  if (process.env.NEXT_PUBLIC_TEST_MODE !== "true") return

  const baseURL = config.projects[0]?.use.baseURL ?? "http://localhost:3000"
  const context = await request.newContext({ baseURL, extraHTTPHeaders: { origin: baseURL } })

  try {
    const signUp = await context.post("/auth/sign-up/email", { data: TEST_USER })
    if (!signUp.ok() && signUp.status() !== 422) {
      throw new Error(`Test user sign-up failed: ${signUp.status()} ${await signUp.text()}`)
    }

    const signIn = await context.post("/auth/sign-in/email", {
      data: { email: TEST_USER.email, password: TEST_USER.password },
    })
    if (!signIn.ok()) {
      throw new Error(`Test user sign-in failed: ${signIn.status()} ${await signIn.text()}`)
    }

    await context.storageState({ path: STORAGE_STATE_PATH })
  } finally {
    await context.dispose()
  }
}
