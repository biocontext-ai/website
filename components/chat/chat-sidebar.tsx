"use client"

import { getMessageText } from "@/components/chat/chat-export"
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { type Conversation, useChatStore } from "@/stores/chat"
import { MessageSquarePlusIcon, MoreHorizontalIcon, PencilIcon, SearchIcon, Trash2Icon } from "lucide-react"
import { type RefObject, useDeferredValue, useId, useState } from "react"

const DAY_MS = 24 * 60 * 60 * 1000

const GROUP_ORDER = ["Today", "Yesterday", "Previous 7 days", "Previous 30 days", "Older"] as const
type GroupLabel = (typeof GROUP_ORDER)[number]

const getGroupLabel = (isoDate: string, now: Date): GroupLabel => {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const time = new Date(isoDate).getTime()
  if (time >= startOfToday) return "Today"
  if (time >= startOfToday - DAY_MS) return "Yesterday"
  if (time >= startOfToday - 7 * DAY_MS) return "Previous 7 days"
  if (time >= startOfToday - 30 * DAY_MS) return "Previous 30 days"
  return "Older"
}

const matchesQuery = (conversation: Conversation, query: string): boolean => {
  if (!query) return true
  if (conversation.title.toLowerCase().includes(query)) return true
  return conversation.messages.some((message) => getMessageText(message).toLowerCase().includes(query))
}

const groupConversations = (conversations: Conversation[], query: string) => {
  const now = new Date()
  const visible = conversations
    .filter((conversation) => conversation.messages.length > 0)
    .filter((conversation) => matchesQuery(conversation, query))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const grouped = new Map<GroupLabel, Conversation[]>()
  for (const conversation of visible) {
    const label = getGroupLabel(conversation.updatedAt, now)
    grouped.set(label, [...(grouped.get(label) ?? []), conversation])
  }
  return GROUP_ORDER.flatMap((label) => {
    const items = grouped.get(label)
    return items ? [{ label, items }] : []
  })
}

interface ConversationRowProps {
  conversation: Conversation
  active: boolean
  onSelect: () => void
  onRename: (title: string) => void
  onDelete: () => void
}

function ConversationRow({ conversation, active, onSelect, onRename, onDelete }: ConversationRowProps) {
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(conversation.title)

  if (renaming) {
    return (
      <form
        className="px-1 py-0.5"
        onSubmit={(event) => {
          event.preventDefault()
          const title = draft.trim()
          if (title && title !== conversation.title) onRename(title)
          setRenaming(false)
        }}
      >
        <label htmlFor={`rename-${conversation.id}`} className="sr-only">
          Conversation title
        </label>
        <Input
          id={`rename-${conversation.id}`}
          value={draft}
          maxLength={120}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={(event) => event.currentTarget.form?.requestSubmit()}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault()
              setDraft(conversation.title)
              setRenaming(false)
            }
          }}
          autoFocus
          className="h-8 text-sm"
        />
      </form>
    )
  }

  return (
    <div
      className={cn(
        "group/row relative flex items-center rounded-md transition-colors",
        active ? "bg-accent text-accent-foreground" : "hover:bg-muted/60",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={active ? "page" : undefined}
        className="focus-visible:ring-ring/50 min-w-0 flex-1 rounded-md px-3 py-2 text-left text-sm outline-none focus-visible:ring-[3px]"
      >
        <span className="block truncate">{conversation.title}</span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="text-muted-foreground mr-1 shrink-0 transition-opacity data-[state=open]:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within/row:opacity-100 [@media(hover:hover)]:group-hover/row:opacity-100"
            aria-label={`Options for ${conversation.title}`}
          >
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => {
              setDraft(conversation.title)
              setRenaming(true)
            }}
          >
            <PencilIcon />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2Icon />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

interface ChatSidebarPanelProps {
  onSelectConversation: (conversationId: string) => void
  onNewConversation: () => void
  onDeleteConversation: (conversationId: string) => void
  searchInputRef?: RefObject<HTMLInputElement | null>
  autoFocusSearch?: boolean
}

function ChatSidebarPanel({
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  searchInputRef,
  autoFocusSearch = false,
}: ChatSidebarPanelProps) {
  const conversations = useChatStore((state) => state.conversations)
  const activeId = useChatStore((state) => state.currentConversationId)
  const updateConversationTitle = useChatStore((state) => state.updateConversationTitle)
  const [query, setQuery] = useState("")
  const deferredQuery = useDeferredValue(query.trim().toLowerCase())
  const [pendingDelete, setPendingDelete] = useState<Conversation | null>(null)
  const searchId = useId()
  const groups = groupConversations(conversations, deferredQuery)

  const savedCount = conversations.filter((conversation) => conversation.messages.length > 0).length

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="space-y-2 p-3">
        <Button type="button" className="w-full justify-start" variant="outline" onClick={onNewConversation}>
          <MessageSquarePlusIcon />
          New conversation
          <kbd className="text-muted-foreground ml-auto hidden font-sans text-xs lg:inline">⇧⌘O</kbd>
        </Button>
        <div className="relative">
          <SearchIcon
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <label htmlFor={searchId} className="sr-only">
            Search conversations
          </label>
          <Input
            id={searchId}
            ref={searchInputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && query) {
                event.preventDefault()
                setQuery("")
              }
            }}
            placeholder="Search conversations"
            autoFocus={autoFocusSearch}
            className="h-9 pl-8 text-sm"
          />
          <kbd className="text-muted-foreground pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 font-sans text-xs lg:inline">
            ⌘K
          </kbd>
        </div>
      </div>

      <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {groups.length === 0 ? (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm">
            {deferredQuery ? "No conversation matches your search." : "Your conversations will appear here."}
          </p>
        ) : (
          groups.map((group) => (
            <section key={group.label} aria-label={group.label} className="mb-3">
              <h2 className="text-muted-foreground px-3 pt-2 pb-1 text-xs font-medium">{group.label}</h2>
              <ul className="space-y-0.5">
                {group.items.map((conversation) => (
                  <li key={conversation.id}>
                    <ConversationRow
                      conversation={conversation}
                      active={conversation.id === activeId}
                      onSelect={() => onSelectConversation(conversation.id)}
                      onRename={(title) => updateConversationTitle(conversation.id, title)}
                      onDelete={() => setPendingDelete(conversation)}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </nav>

      <p className="text-muted-foreground border-t px-4 py-3 text-center text-xs">
        {savedCount} {savedCount === 1 ? "conversation" : "conversations"} saved in this browser only.
      </p>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{pendingDelete?.title}&quot; is stored only in this browser. Once deleted, it cannot be recovered.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (pendingDelete) onDeleteConversation(pendingDelete.id)
                setPendingDelete(null)
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export function ChatSidebarDesktop(props: ChatSidebarPanelProps) {
  return (
    <aside aria-label="Conversation history" className="bg-muted/20 hidden w-72 shrink-0 border-r lg:flex">
      <ChatSidebarPanel {...props} />
    </aside>
  )
}

export function ChatSidebarMobile({
  open,
  onOpenChange,
  ...props
}: ChatSidebarPanelProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[min(20rem,85vw)] gap-0 p-0" aria-describedby={undefined}>
        <SheetHeader className="border-b p-4">
          <SheetTitle>Conversations</SheetTitle>
        </SheetHeader>
        <ChatSidebarPanel {...props} />
      </SheetContent>
    </Sheet>
  )
}
