"use client"

import { conversationToMarkdown, downloadConversation } from "@/components/chat/chat-export"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { useChatStore } from "@/stores/chat"
import {
  ClipboardCopyIcon,
  EraserIcon,
  FileJsonIcon,
  FileTextIcon,
  KeyboardIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
} from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

interface ChatSettingsProps {
  onBeforeReset: () => void
  onCleared: () => void
}

const SHORTCUTS = [
  { keys: "Enter", label: "Send message" },
  { keys: "Shift + Enter", label: "New line" },
  { keys: "Esc", label: "Stop the answer" },
  { keys: "⌘/Ctrl + K", label: "Search conversations" },
  { keys: "⌘/Ctrl + Shift + O", label: "New conversation" },
]

export default function ChatSettings({ onBeforeReset, onCleared }: ChatSettingsProps) {
  const conversation = useChatStore((state) => state.getCurrentConversation())
  const clearMessages = useChatStore((state) => state.clearMessages)
  const resetAllSettings = useChatStore((state) => state.resetAllSettings)
  const [confirm, setConfirm] = useState<"clear" | "reset" | null>(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const { copy } = useCopyToClipboard()
  const hasMessages = (conversation?.messages.length ?? 0) > 0

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Conversation options">
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel>Export this conversation</DropdownMenuLabel>
          <DropdownMenuGroup>
            <DropdownMenuItem
              disabled={!hasMessages}
              onSelect={async () => {
                if (conversation && (await copy(conversationToMarkdown(conversation)))) {
                  toast.success("Conversation copied as Markdown")
                }
              }}
            >
              <ClipboardCopyIcon />
              Copy as Markdown
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!hasMessages}
              onSelect={() => conversation && downloadConversation(conversation, "markdown")}
            >
              <FileTextIcon />
              Download Markdown (.md)
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={!hasMessages}
              onSelect={() => conversation && downloadConversation(conversation, "json")}
            >
              <FileJsonIcon />
              Download JSON (.json)
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setShowShortcuts(true)}>
            <KeyboardIcon />
            Keyboard shortcuts
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!hasMessages} onSelect={() => setConfirm("clear")}>
            <EraserIcon />
            Clear this conversation
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirm("reset")}>
            <RotateCcwIcon />
            Reset all chat settings
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "reset" ? "Reset all chat settings?" : "Clear this conversation?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "reset"
                ? "This deletes all conversations, saved API keys and MCP server choices in this browser and restores the defaults. It cannot be undone."
                : "This deletes all messages in this conversation from this browser. It cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                onBeforeReset()
                if (confirm === "reset") {
                  resetAllSettings()
                  toast.success("Chat settings reset")
                } else {
                  clearMessages()
                  toast.success("Conversation cleared")
                }
                onCleared()
                setConfirm(null)
              }}
            >
              {confirm === "reset" ? "Reset everything" : "Clear conversation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showShortcuts} onOpenChange={setShowShortcuts}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keyboard shortcuts</DialogTitle>
            <DialogDescription>These shortcuts work anywhere on the chat page.</DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {SHORTCUTS.map((shortcut) => (
              <div key={shortcut.keys} className="contents">
                <dt>
                  <kbd className="bg-muted rounded border px-1.5 py-0.5 font-sans text-xs">{shortcut.keys}</kbd>
                </dt>
                <dd className="text-muted-foreground">{shortcut.label}</dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </>
  )
}
