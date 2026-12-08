"use client"

import Chat from "@/components/chat/chat"
import { type DemoScenario, EXAMPLE_PROMPTS } from "@/components/chat/chat-examples"
import { CHAT_DEMO_STORE_STORAGE_KEY, DEFAULT_CHAT_MODEL, getChatModel } from "@/lib/chat-models"
import type { ChatErrorPayload, ChatMessageMetadata, ChatUIMessage } from "@/lib/chat-schema"
import { useChatStore } from "@/stores/chat"
import { createChat } from "@shadcn/helpers/ai-sdk"
import type { ChatTransport } from "ai"
import { useEffect, useMemo, useState } from "react"

const TOOLS_PROMPT = EXAMPLE_PROMPTS[0].prompt
const ERROR_PROMPT = "Show me what happens when the model fails."
const DEMO_API_KEY = "demo-key-never-sent"

const KNOWLEDGEBASE = "BioContextAI Knowledgebase MCP"

const demoMetadata: ChatMessageMetadata = {
  modelId: "claude-opus-5-5",
  provider: "anthropic",
  durationMs: 4200,
  reasoningMs: 1300,
  contextTokens: 3100,
  finishReason: "stop",
  stoppedBy: "model",
  usage: { inputTokens: 5200, outputTokens: 640, totalTokens: 5840 },
}

const errorText = (payload: ChatErrorPayload): string => JSON.stringify(payload)

const createScenario = (scenario: DemoScenario): ChatTransport<ChatUIMessage> => {
  const fallback = "This demo only knows its scripted turns. Start a new conversation to replay it."

  if (scenario === "error") {
    return createChat<ChatUIMessage>()
      .user(ERROR_PROMPT)
      .error(
        errorText({ code: "provider_error", message: "The model could not answer this message. Please try again." }),
      )
      .transport({ fallback }) as ChatTransport<ChatUIMessage>
  }

  return createChat<ChatUIMessage>()
    .user(TOOLS_PROMPT)
    .assistant(
      ({ writer }) => {
        writer.reasoning(
          "The user asks for STRING interactions of SYNPO in human, so I will query STRING for taxon 9606.",
        )
        writer
          .tool("m1a2b3c_get_string_interactions", {
            dynamic: true,
            title: "Get STRING interactions",
            toolMetadata: { serverName: KNOWLEDGEBASE, toolName: "get_string_interactions" },
            input: { protein_symbol: "SYNPO", species: "9606", min_score: 700 },
          })
          .sleep(1500)
          .output({
            content: [
              {
                type: "text",
                text: "SYNPO interacts with **ACTN4** (combined score 0.92), **MAGI1** (0.81) and **BAIAP2** (0.74).",
              },
            ],
          })
        writer
          .tool("m1a2b3c_get_uniprot_entry", {
            dynamic: true,
            title: "Get UniProt entry",
            toolMetadata: { serverName: KNOWLEDGEBASE, toolName: "get_uniprot_entry" },
            input: { gene_symbol: "SYNPO", organism: "human" },
          })
          .sleep(300)
          .error("The UniProt service did not respond in time.")
        writer.text(
          "According to **STRING**, human SYNPO interacts most strongly with:\n\n| Partner | Combined score |\n| --- | --- |\n| ACTN4 | 0.92 |\n| MAGI1 | 0.81 |\n| BAIAP2 | 0.74 |\n\nThe UniProt lookup failed, so the protein function is not included.",
        )
      },
      { metadata: demoMetadata },
    )
    .transport({ fallback, delayMs: 10 }) as ChatTransport<ChatUIMessage>
}

export default function ChatDemo({ scenario }: { scenario: DemoScenario }) {
  const transport = useMemo(() => createScenario(scenario), [scenario])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (useChatStore.persist.getOptions().name !== CHAT_DEMO_STORE_STORAGE_KEY) {
      window.location.reload()
      return
    }
    const store = useChatStore.getState()
    store.createConversation()
    const provider = (getChatModel(store.selectedModel) ?? getChatModel(DEFAULT_CHAT_MODEL)!).provider
    if (scenario === "no-key") store.setApiKeyForProvider(provider, null)
    else if (!store.apiKeys[provider]) store.setApiKeyForProvider(provider, DEMO_API_KEY)
    setReady(true)
  }, [scenario])

  return ready ? <Chat name="Demo user" transport={transport} /> : null
}
