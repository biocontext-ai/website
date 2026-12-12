"use client"

import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { authClient } from "@/lib/auth-client"
import { clearChatStorage } from "@/stores/chat-storage"
import { LogOut } from "lucide-react"
import { useRouter } from "next/navigation"

export function SignOutMenuItem() {
  const router = useRouter()

  const signOut = async () => {
    clearChatStorage()
    await authClient.signOut()
    router.replace("/")
    router.refresh()
  }

  return (
    <DropdownMenuItem onSelect={() => void signOut()}>
      <LogOut />
      Sign out
    </DropdownMenuItem>
  )
}
