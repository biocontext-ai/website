import { type APIRequestContext, expect, type Page, test } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { Client } from "pg"

const STRING_PROMPT = "Which proteins interact with human SYNPO according to STRING?"
const ERROR_PROMPT = "Show me what happens when the model fails."

const chatBody = (overrides: Record<string, unknown> = {}) => ({
  id: "test-conversation",
  trigger: "submit-message",
  messages: [{ id: "m1", role: "user", parts: [{ type: "text", text: "Hello" }] }],
  mcpServers: [],
  apiKey: null,
  selectedModel: "claude-opus-5-5",
  ...overrides,
})

const openDemo = async (page: Page, scenario: "tools" | "error" | "no-key") => {
  const response = await page.goto(`/chat/demo?scenario=${scenario}`)
  test.skip(response?.status() === 404, "The chat demo route is only available in development and test builds")
  await expect(page.getByLabel("Message BioContextAI Chat")).toBeVisible()
}

const sendPrompt = async (page: Page, text: string) => {
  const input = page.getByLabel("Message BioContextAI Chat")
  await input.fill(text)
  await input.press("Enter")
}

test.describe("Chat page", () => {
  test("asks signed-out visitors to sign in and previews example questions", async ({ page }) => {
    await page.goto("/chat")
    await expect(page.getByRole("heading", { name: "Sign in to use BioContextAI Chat" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Sign in to continue" })).toHaveAttribute(
      "href",
      "/signin?callbackUrl=/chat",
    )
    await expect(page.getByText(STRING_PROMPT)).toBeVisible()
  })

  test("sign-in prompt fits a phone screen", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto("/chat")
    await expect(page.getByRole("link", { name: "Sign in to continue" })).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
})

test.describe("Chat UI with scripted conversations", () => {
  test("empty state shows example prompts and the data use notice", async ({ page }) => {
    await openDemo(page, "tools")

    await expect(page.getByRole("heading", { name: "What would you like to look up?" })).toBeVisible()
    const examples = page.locator('[data-slot="suggestions"] button')
    await expect(examples).toHaveCount(6)

    await page.getByRole("button", { name: "About & data use" }).click()
    await expect(page.getByText("Your conversations stay in this browser")).toBeVisible()
  })

  test("starts without MCP servers and explains how to add one", async ({ page }) => {
    await openDemo(page, "tools")

    await expect(page.getByTestId("no-mcp-servers-hint")).toContainText("the assistant needs an MCP server")
    await page.getByRole("button", { name: /^MCP servers: 0 enabled/ }).click()
    const dialog = page.getByRole("dialog", { name: "MCP servers" })
    await expect(dialog).toContainText("No servers enabled yet")
  })

  test("example prompt runs tools, shows reasoning, tool states and the answer", async ({ page }) => {
    await openDemo(page, "tools")

    await page.getByRole("button", { name: new RegExp(STRING_PROMPT) }).click()

    const log = page.getByRole("log")
    await expect(log.locator('[data-role="user"]')).toContainText(STRING_PROMPT)

    const stringTool = page.locator('[data-tool-name="m1a2b3c_get_string_interactions"]')
    await expect(stringTool).toContainText("BioContextAI Knowledgebase MCP")
    await expect(stringTool).toContainText("Get STRING interactions")
    await expect(stringTool.locator('[data-tool-status="running"]')).toBeVisible()
    await expect(stringTool.locator('[data-tool-status="done"]')).toBeVisible({ timeout: 10_000 })

    const uniprotTool = page.locator('[data-tool-name="m1a2b3c_get_uniprot_entry"]')
    await expect(uniprotTool.locator('[data-tool-status="error"]')).toBeVisible()

    await expect(page.getByText("The UniProt lookup failed")).toBeVisible()
    await expect(page.getByRole("table")).toContainText("ACTN4")
    await expect(page.getByRole("button", { name: /Show reasoning/ })).toBeVisible()

    await stringTool.getByRole("button", { name: /Done: Get STRING interactions/ }).click()
    await expect(stringTool.getByRole("region", { name: "Input" })).toContainText('"protein_symbol": "SYNPO"')
    await expect(stringTool.getByRole("region", { name: "Output" })).toContainText("ACTN4")

    await uniprotTool.getByRole("button", { name: /Failed: Get UniProt entry/ }).click()
    await expect(uniprotTool.getByRole("region", { name: "Error" })).toContainText("did not respond in time")

    await expect(page.getByTestId("message-usage")).toContainText("tokens")
  })

  test("regenerate replaces the answer instead of adding a second one", async ({ page }) => {
    await openDemo(page, "tools")
    await sendPrompt(page, STRING_PROMPT)

    const answers = page.locator('[data-role="assistant"]')
    await expect(page.getByText("The UniProt lookup failed")).toBeVisible({ timeout: 10_000 })
    await expect(answers).toHaveCount(1)

    await answers.first().hover()
    await page.getByRole("button", { name: "Regenerate answer" }).click()
    await expect(page.locator('[data-tool-status="running"]').first()).toBeVisible()
    await expect(page.getByText("The UniProt lookup failed")).toBeVisible({ timeout: 10_000 })
    await expect(answers).toHaveCount(1)
  })

  test("conversation is saved and listed in the sidebar", async ({ page }) => {
    await openDemo(page, "tools")
    await sendPrompt(page, STRING_PROMPT)
    await expect(page.getByText("The UniProt lookup failed")).toBeVisible({ timeout: 10_000 })

    const history = page.getByRole("navigation", { name: "Conversations" })
    await expect(history.getByRole("button", { name: /^Which proteins interact with human SYNPO/ })).toBeVisible()

    await page.keyboard.press("ControlOrMeta+k")
    await expect(page.getByRole("searchbox", { name: "Search conversations" })).toBeFocused()
    await page.keyboard.type("no such conversation")
    await expect(history).toContainText("No conversation matches your search.")
  })

  test("errors show a card with a retry button", async ({ page }) => {
    await openDemo(page, "error")
    await sendPrompt(page, ERROR_PROMPT)

    const card = page.getByTestId("chat-error")
    await expect(card).toHaveAttribute("data-error-code", "provider_error")
    await expect(card).toContainText("The model could not answer this message")
    await card.getByRole("button", { name: "Retry" }).click()
    await expect(page.getByTestId("chat-error")).toBeVisible()
    await expect(page.locator('[data-role="user"]')).toHaveCount(1)
  })

  test("without a key, the empty state and composer invite adding one before anything is sent", async ({ page }) => {
    await openDemo(page, "no-key")

    const invite = page.getByTestId("api-key-invite")
    await expect(invite).toContainText("Add your API key to start")
    await expect(invite).toContainText("Your key stays in this browser")
    await expect(page.getByLabel("Message BioContextAI Chat")).toHaveAttribute(
      "placeholder",
      "Add your Anthropic API key to start chatting…",
    )
    await expect(page.getByRole("button", { name: "Model: Claude Opus 5.5. Change model" })).toBeVisible()
    await expect(page.getByText("Free", { exact: true })).toHaveCount(0)

    await sendPrompt(page, STRING_PROMPT)
    const dialog = page.getByRole("dialog", { name: "Add your Anthropic API key" })
    await expect(dialog).toBeVisible()
    await expect(page.locator('[data-role="user"]')).toHaveCount(0)
    await dialog.getByRole("button", { name: "Cancel" }).click()
    await expect(page.getByLabel("Message BioContextAI Chat")).toHaveValue(STRING_PROMPT)

    await invite.getByRole("button", { name: "Add your Anthropic API key" }).click()
    await dialog.getByLabel("Anthropic API key").fill("sk-ant-demo")
    await dialog.getByRole("button", { name: "Save and use Claude Opus 5.5" }).click()
    await expect(invite).toBeHidden()

    await page.getByLabel("Message BioContextAI Chat").press("Enter")
    await expect(page.getByText("The UniProt lookup failed")).toBeVisible({ timeout: 10_000 })
  })
})

test.describe("Chat storage migration", () => {
  test("maps retired model ids and titles old conversations from their first question", async ({ page }) => {
    await page.addInitScript(() => {
      const createdAt = "2026-11-01T10:00:00.000Z"
      window.localStorage.setItem(
        "biocontext-chat-demo-store",
        JSON.stringify({
          version: 8,
          state: {
            mcpServers: [{ name: "BioContextAI Knowledgebase MCP", url: "https://biocontext-kb.fastmcp.app/mcp" }],
            selectedModel: "claude-fable-5-1",
            googleApiKey: null,
            openaiApiKey: null,
            anthropicApiKey: "sk-ant-placeholder",
            groqApiKey: null,
            ownerId: "legacy-owner",
            currentConversationId: "legacy-conversation",
            conversations: [
              {
                id: "legacy-conversation",
                title: "November 1, 2026 at 10:00 AM",
                createdAt,
                messages: [
                  {
                    id: "legacy-user",
                    role: "user",
                    parts: [{ type: "text", text: "Which Reactome pathways involve BRCA1?" }],
                  },
                ],
              },
            ],
          },
        }),
      )
    })
    await openDemo(page, "tools")

    await expect(page.getByRole("button", { name: "Model: Claude Fable 5.2. Change model" })).toBeVisible()
    await expect(page.getByRole("button", { name: /^MCP servers: 0 enabled/ })).toBeVisible()
    const history = page.getByRole("navigation", { name: "Conversations" })
    const legacyConversation = history.getByRole("button", {
      name: "Which Reactome pathways involve BRCA1?",
      exact: true,
    })
    await expect(legacyConversation).toBeVisible()
    await legacyConversation.click()
    await expect(page.locator('[data-role="user"]')).toContainText("Which Reactome pathways involve BRCA1?")
  })
})

test.describe("Chat storage migration of retired MCP servers", () => {
  test("drops the former hosted Knowledgebase servers and keeps the others", async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "biocontext-chat-demo-store",
        JSON.stringify({
          version: 11,
          state: {
            mcpServers: [
              { name: "BioContextAI Knowledgebase MCP", url: "https://biocontext-kb.fastmcp.app/mcp" },
              { name: "Legacy Knowledgebase", url: "https://mcp.biocontext.ai/mcp" },
              { name: "Cellosaurus", url: "https://unofficial-cellosaurus-mcp.fastmcp.app/mcp" },
              { name: "Example server", url: "https://example.org/mcp" },
            ],
            selectedModel: "claude-opus-5-5",
            apiKeys: { google: null, openai: null, anthropic: "sk-ant-placeholder", groq: null },
            ownerId: "legacy-owner",
            currentConversationId: null,
            conversations: [],
          },
        }),
      )
    })
    await openDemo(page, "tools")

    await page.getByRole("button", { name: /^MCP servers: 1 enabled/ }).click()
    const dialog = page.getByRole("dialog", { name: "MCP servers" })
    await expect(dialog.getByText("Example server")).toBeVisible()
    await expect(dialog).not.toContainText("fastmcp.app")
    await expect(dialog).not.toContainText("mcp.biocontext.ai")
  })
})

test.describe("Chat storage migration to bring-your-own-key", () => {
  const storeWithFreeModel = (keys: Record<string, string | null>) => ({
    version: 9,
    state: {
      mcpServers: [],
      selectedModel: "gemini-4-hydrogen",
      googleApiKey: null,
      openaiApiKey: null,
      anthropicApiKey: null,
      groqApiKey: null,
      ...keys,
      ownerId: "legacy-owner",
      currentConversationId: null,
      conversations: [],
    },
  })

  test("moves users of the former free model to a model they hold a key for", async ({ page }) => {
    await page.addInitScript(
      (stored) => {
        window.localStorage.setItem("biocontext-chat-demo-store", JSON.stringify(stored))
      },
      storeWithFreeModel({ openaiApiKey: "sk-placeholder" }),
    )
    await openDemo(page, "tools")
    await expect(page.getByRole("button", { name: "Model: GPT-6 Luna. Change model" })).toBeVisible()
  })

  test("keeps the Google model for users who added their own Google key", async ({ page }) => {
    await page.addInitScript(
      (stored) => {
        window.localStorage.setItem("biocontext-chat-demo-store", JSON.stringify(stored))
      },
      storeWithFreeModel({ googleApiKey: "AIza-placeholder" }),
    )
    await openDemo(page, "tools")
    await expect(page.getByRole("button", { name: "Model: Gemini 4 Hydrogen. Change model" })).toBeVisible()
  })

  test("moves users without any key to the default model", async ({ page }) => {
    await page.addInitScript((stored) => {
      window.localStorage.setItem("biocontext-chat-demo-store", JSON.stringify(stored))
    }, storeWithFreeModel({}))
    await openDemo(page, "no-key")
    await expect(page.getByRole("button", { name: "Model: Claude Opus 5.5. Change model" })).toBeVisible()
    await expect(page.getByTestId("api-key-invite")).toBeVisible()
  })
})

test.describe("Chat demo storage", () => {
  test("keeps demo conversations out of the real chat history and starts each visit fresh", async ({ page }) => {
    await openDemo(page, "tools")
    await sendPrompt(page, STRING_PROMPT)
    await expect(page.getByText("The UniProt lookup failed")).toBeVisible({ timeout: 10_000 })

    const realStore = await page.evaluate(() => window.localStorage.getItem("biocontext-chat-store"))
    expect(realStore).toBeNull()

    await openDemo(page, "error")
    await expect(page.getByRole("heading", { name: "What would you like to look up?" })).toBeVisible()
    await sendPrompt(page, ERROR_PROMPT)
    await expect(page.getByTestId("chat-error")).toHaveAttribute("data-error-code", "provider_error")
  })
})

test.describe("Chat UI on a phone", () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true })

  test("does not open the keyboard on load and fits the screen", async ({ page }) => {
    await openDemo(page, "tools")

    await expect(page.getByLabel("Message BioContextAI Chat")).not.toBeFocused()
    await page.getByRole("button", { name: "Show conversations" }).click()
    await expect(page.getByRole("dialog", { name: "Conversations" })).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog", { name: "Conversations" })).toBeHidden()

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
})

test.describe("Chat API", () => {
  test("rejects requests without a session", async ({ request }) => {
    const response = await request.post("/api/chat", { data: chatBody() })
    expect(response.status()).toBe(401)
    expect(await response.json()).toMatchObject({ code: "auth_required" })
  })

  test.describe("with a signed-in test user", () => {
    let api: APIRequestContext
    let db: Client | undefined
    let userId: string | undefined

    test.beforeAll(async ({ playwright, baseURL }) => {
      api = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { origin: baseURL ?? "" } })
      const email = `chat-test-${randomUUID()}@example.test`
      const signUp = await api.post("/auth/sign-up/email", {
        data: { email, password: `Pw-${randomUUID()}`, name: "Chat Test" },
      })
      if (signUp.ok()) {
        const body = (await signUp.json()) as { user?: { id?: string } }
        userId = body.user?.id
      }
      if (process.env.DATABASE_URL) {
        db = new Client({ connectionString: process.env.DATABASE_URL })
        await db.connect()
      }
    })

    test.afterAll(async () => {
      if (db && userId) await db.query('DELETE FROM "User" WHERE id = $1', [userId])
      await db?.end()
      await api?.dispose()
    })

    test("rejects an unknown model", async () => {
      test.skip(!userId, "Test-mode sign-up is not available")
      const response = await api.post("/api/chat", { data: chatBody({ selectedModel: "not-a-real-model" }) })
      expect(response.status()).toBe(400)
      expect(await response.json()).toMatchObject({ code: "unsupported_model" })
    })

    test("rejects a request without an API key", async () => {
      test.skip(!userId, "Test-mode sign-up is not available")
      const response = await api.post("/api/chat", { data: chatBody() })
      expect(response.status()).toBe(400)
      expect(await response.json()).toMatchObject({ code: "missing_api_key", provider: "anthropic" })
    })

    test("needs the user's own key for every provider, including Google", async () => {
      test.skip(!userId, "Test-mode sign-up is not available")
      const response = await api.post("/api/chat", { data: chatBody({ selectedModel: "gemini-4-hydrogen" }) })
      expect(response.status()).toBe(400)
      expect(await response.json()).toMatchObject({ code: "missing_api_key", provider: "google" })
    })

    test("rejects messages longer than the prompt limit", async () => {
      test.skip(!userId, "Test-mode sign-up is not available")
      const messages = [{ id: "m1", role: "user", parts: [{ type: "text", text: "a".repeat(8001) }] }]
      const response = await api.post("/api/chat", { data: chatBody({ messages }) })
      expect(response.status()).toBe(400)
      expect(await response.json()).toMatchObject({ code: "invalid_request" })
    })
  })
})
