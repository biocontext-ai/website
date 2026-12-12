import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { CHAT_MODELS, DEFAULT_CHAT_MODEL, getChatModel, getPreferredModelId } from "./chat-models"

void describe("getPreferredModelId", () => {
  void it("uses the default model when no key is stored", () => {
    assert.equal(getPreferredModelId([]), DEFAULT_CHAT_MODEL)
  })

  void it("uses the default model when its provider has a key", () => {
    assert.equal(getPreferredModelId(["google", "anthropic"]), DEFAULT_CHAT_MODEL)
  })

  void it("uses the first model of a provider that has a key", () => {
    assert.equal(getPreferredModelId(["openai"]), "gpt-6-luna")
    assert.equal(getPreferredModelId(["groq", "google"]), "gemini-4-hydrogen")
  })
})

void describe("chat models", () => {
  void it("default to a model that exists", () => {
    assert.ok(getChatModel(DEFAULT_CHAT_MODEL))
  })

  void it("have unique ids", () => {
    assert.equal(new Set(CHAT_MODELS.map((model) => model.id)).size, CHAT_MODELS.length)
  })
})
