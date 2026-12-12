import { cn } from "@/lib/utils"
import { Suspense } from "react"
import { MainNav, MainNavContent } from "./main-nav"
import { ThemeToggle } from "./theme-toggle"
import UserButton from "./user-button"

export default function Header({ className }: { className?: string }) {
  const actions = (
    <>
      <ThemeToggle />
      <Suspense fallback={<div className="size-8" aria-hidden />}>
        <UserButton />
      </Suspense>
    </>
  )

  return (
    <>
      <header
        className={cn(
          "bg-background/85 supports-backdrop-filter:bg-background/70 flex border-b backdrop-blur-md",
          className,
        )}
      >
        <div className="container mx-auto flex h-16 w-full items-center px-4 sm:px-6 lg:px-8">
          <Suspense fallback={<MainNavContent pathname={null}>{actions}</MainNavContent>}>
            <MainNav>{actions}</MainNav>
          </Suspense>
        </div>
      </header>
    </>
  )
}
