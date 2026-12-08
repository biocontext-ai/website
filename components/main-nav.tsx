"use client"

import { PUBLICATION_URL } from "@/lib/publication"
import { cn } from "@/lib/utils"
import { ArrowUpRight, BookOpen, Menu, MessagesSquare } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import React, { useState } from "react"
import Logo from "./logo"
import { SOCIAL_LINKS, type SocialLink } from "./social-links"
import { Button } from "./ui/button"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "./ui/navigation-menu"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet"

interface NavItem {
  href: string
  title: string
}

const NAV_ITEMS: NavItem[] = [
  { href: "/registry", title: "Registry" },
  { href: "/docs", title: "Docs" },
  { href: "/chat", title: "Chat" },
  { href: "/collection", title: "Collections" },
  { href: "/blog", title: "Blog" },
]

const EXTERNAL_ITEMS: SocialLink[] = [
  ...SOCIAL_LINKS,
  {
    href: PUBLICATION_URL,
    label: "Publication",
    description: "Our Correspondence in Nature Biotechnology",
    icon: <BookOpen className="size-4" />,
  },
]

function isActivePath(pathname: string | null, href: string): boolean {
  if (pathname === null) return false
  return pathname === href || pathname.startsWith(`${href}/`)
}

function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "from-primary bg-linear-to-br to-indigo-700 bg-clip-text font-bold tracking-tight text-transparent dark:to-indigo-400",
        className,
      )}
    >
      BioContextAI
    </span>
  )
}

export function MainNav({ children }: { children?: React.ReactNode }) {
  const pathname = usePathname()

  return <MainNavContent pathname={pathname}>{children}</MainNavContent>
}

export function MainNavContent({ pathname, children }: { pathname: string | null; children?: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <div className="flex w-full items-center justify-between gap-4">
      <div className="flex items-center gap-6">
        <Link
          href="/"
          aria-label="BioContextAI home"
          className="focus-visible:ring-ring flex items-center gap-2 rounded-md outline-hidden focus-visible:ring-[3px]"
        >
          <Logo className="h-7 w-auto sm:h-8" aria-hidden />
          <Wordmark className="text-lg min-[960px]:max-xl:hidden" />
        </Link>

        <NavigationMenu viewport={false} className="hidden min-[960px]:flex" aria-label="Main">
          <NavigationMenuList>
            {NAV_ITEMS.map((item) => {
              const active = isActivePath(pathname, item.href)
              return (
                <NavigationMenuItem key={item.href}>
                  <NavigationMenuLink
                    asChild
                    active={active}
                    className={cn(
                      navigationMenuTriggerStyle(),
                      "text-muted-foreground hover:text-foreground relative bg-transparent data-active:bg-transparent",
                      "data-active:text-foreground data-active:after:bg-primary data-active:after:absolute data-active:after:inset-x-3 data-active:after:-bottom-[15px] data-active:after:h-0.5 data-active:after:rounded-full",
                    )}
                  >
                    <Link href={item.href}>{item.title}</Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
              )
            })}
            <NavigationMenuItem>
              <NavigationMenuTrigger className="text-muted-foreground hover:text-foreground data-[state=open]:text-foreground bg-transparent">
                Community
              </NavigationMenuTrigger>
              <NavigationMenuContent className="right-0 left-auto">
                <ul className="grid w-80 gap-1 p-1">
                  {EXTERNAL_ITEMS.map((item) => (
                    <li key={item.href}>
                      <NavigationMenuLink asChild className="flex-row items-start gap-3">
                        <a href={item.href} target="_blank" rel="noopener noreferrer">
                          <span className="bg-muted text-foreground mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md">
                            {item.icon}
                          </span>
                          <span className="flex min-w-0 flex-col gap-0.5">
                            <span className="flex items-center gap-1 font-medium">
                              {item.label}
                              <ArrowUpRight className="text-muted-foreground size-3.5" aria-hidden />
                              <span className="sr-only">(opens in a new tab)</span>
                            </span>
                            <span className="text-muted-foreground text-xs leading-snug">{item.description}</span>
                          </span>
                        </a>
                      </NavigationMenuLink>
                    </li>
                  ))}
                </ul>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </div>

      <div className="flex items-center gap-2">
        {children}
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="min-[960px]:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[300px] gap-0 p-0 sm:w-[360px]">
            <SheetHeader className="border-b px-5 py-4">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Link href="/" onClick={closeMenu} className="flex w-fit items-center gap-2">
                <Logo className="h-7 w-auto" aria-hidden />
                <Wordmark className="text-lg" />
              </Link>
            </SheetHeader>
            <nav aria-label="Main" className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
              <ul className="flex flex-col gap-0.5">
                {NAV_ITEMS.map((item) => {
                  const active = isActivePath(pathname, item.href)
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={closeMenu}
                        aria-current={active ? "page" : undefined}
                        className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring aria-[current=page]:bg-accent aria-[current=page]:text-foreground aria-[current=page]:before:bg-primary relative flex items-center rounded-md px-3 py-2.5 text-base font-medium outline-hidden transition-colors focus-visible:ring-[3px] aria-[current=page]:before:absolute aria-[current=page]:before:inset-y-2 aria-[current=page]:before:left-0 aria-[current=page]:before:w-0.5 aria-[current=page]:before:rounded-full"
                      >
                        {item.title}
                      </Link>
                    </li>
                  )
                })}
              </ul>
              <div className="flex flex-col gap-1">
                <p className="text-muted-foreground flex items-center gap-2 px-3 text-xs font-medium tracking-wide uppercase">
                  <MessagesSquare className="size-3.5" aria-hidden />
                  Community
                </p>
                <ul className="flex flex-col gap-0.5">
                  {EXTERNAL_ITEMS.map((item) => (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={closeMenu}
                        className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium outline-hidden transition-colors focus-visible:ring-[3px]"
                      >
                        {item.icon}
                        {item.label}
                        <ArrowUpRight className="ml-auto size-4 opacity-60" aria-hidden />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  )
}
