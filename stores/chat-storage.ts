import { CHAT_DEMO_STORE_STORAGE_KEY, CHAT_STORE_STORAGE_KEY } from "@/lib/chat-models"
import type { StateStorage } from "zustand/middleware"

export const CHAT_STORAGE_ERROR_EVENT = "biocontext-chat-storage-error"

export const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value)
    } catch (error) {
      console.error("Failed to save chat history:", error)
      window.dispatchEvent(new Event(CHAT_STORAGE_ERROR_EVENT))
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name)
    } catch (error) {
      console.error("Failed to remove chat history:", error)
    }
  },
}

export const clearChatStorage = (): void => {
  void safeLocalStorage.removeItem(CHAT_STORE_STORAGE_KEY)
  void safeLocalStorage.removeItem(CHAT_DEMO_STORE_STORAGE_KEY)
}
