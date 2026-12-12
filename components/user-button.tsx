import { auth } from "@/auth"
import { isUserAdmin } from "@/lib/auth"
import { Settings, ShieldCheck, User } from "lucide-react"
import Link from "next/link"
import { SignOutMenuItem } from "./sign-out-menu-item"
import { Avatar, AvatarImage } from "./ui/avatar"
import { Button } from "./ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu"

export default async function UserButton() {
  const session = await auth()
  if (!session?.user)
    return (
      <Button size="sm" asChild>
        <Link href="/signin">Sign in</Link>
      </Button>
    )

  const adminStatus = await isUserAdmin(session.user.id)

  return (
    <div className="flex items-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="bg-accent hover:ring-ring/40 relative size-8 rounded-full p-0 transition-shadow hover:ring-2"
            aria-label="Account menu"
          >
            {session.user.image ? (
              <Avatar className="size-8">
                <AvatarImage src={session.user.image} alt={session.user.name ?? ""} />
              </Avatar>
            ) : (
              <User className="text-muted-foreground h-4 w-4" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56 p-2" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-3">
              <p className="text-sm leading-none font-medium">{session.user.name}</p>
              <p className="text-muted-foreground truncate text-xs leading-none">{session.user.email}</p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/settings" className="flex cursor-pointer items-center gap-2">
              <Settings className="h-4 w-4" />
              Settings
            </Link>
          </DropdownMenuItem>
          {adminStatus && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/admin/user" className="flex cursor-pointer items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Admin panel
                </Link>
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          <SignOutMenuItem />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
