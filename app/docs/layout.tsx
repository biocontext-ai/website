"use client"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import {
  ArrowUpRight,
  BadgeCheck,
  BookDashed,
  BookText,
  ChevronLeft,
  ChevronRight,
  Code2,
  Edit,
  FileText,
  Home,
  Landmark,
  MessageSquare,
  PlusCircle,
  Server,
  ShieldUser,
  Speech,
  TrainTrack,
  Users2,
  Wrench,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Fragment } from "react"
import OnThisPage from "./on-this-page"

const sidebarItems = [
  {
    title: "Introduction",
    items: [
      {
        title: "Start",
        href: "/docs",
        icon: Home,
      },
    ],
  },
  {
    title: "BioContextAI Registry",
    items: [
      {
        title: "Registry",
        href: "/docs/registry",
        icon: FileText,
      },
      {
        title: "Using tools",
        href: "/docs/registry/using-tools",
        icon: Wrench,
      },
      {
        title: "Contributing",
        href: "/docs/registry/contributing",
        icon: PlusCircle,
      },
      {
        title: "Server template",
        href: "/docs/registry/template",
        icon: BookDashed,
      },
      {
        title: "Public API",
        href: "/docs/registry/api",
        icon: Landmark,
      },
      {
        title: "Official MCP Registry",
        href: "/docs/registry/mcp-registry",
        icon: BadgeCheck,
      },
      {
        title: "Developer links",
        href: "/docs/registry/developer-links",
        icon: Code2,
      },
    ],
  },
  {
    title: "Knowledgebase MCP",
    items: [
      {
        title: "Knowledgebase MCP",
        href: "/docs/knowledgebase",
        icon: Server,
      },
      {
        title: "Add to a chatbot",
        href: "/docs/knowledgebase/chatbot",
        icon: MessageSquare,
      },
      {
        title: "Add to an IDE",
        href: "/docs/knowledgebase/ide",
        icon: Edit,
      },
      {
        title: "API documentation",
        href: "https://docs.kb.biocontext.ai",
        icon: BookText,
      },
    ],
  },
  {
    title: "BioContextAI Community",
    items: [
      {
        title: "Team",
        href: "/docs/community/team",
        icon: Users2,
      },
      {
        title: "Governance",
        href: "/docs/community/governance",
        icon: Speech,
      },
      {
        title: "Code of Conduct",
        href: "/docs/community/conduct",
        icon: ShieldUser,
      },
      {
        title: "Roadmap",
        href: "/docs/community/roadmap",
        icon: TrainTrack,
      },
    ],
  },
]

interface DocsPage {
  title: string
  href: string
  group: string
}

const isExternal = (href: string): boolean => href.startsWith("http")

const internalPages: DocsPage[] = sidebarItems.flatMap((group) =>
  group.items.filter((item) => !isExternal(item.href)).map((item) => ({ ...item, group: group.title })),
)

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const currentPageIndex = internalPages.findIndex((page) => page.href === pathname)
  const currentPage = currentPageIndex >= 0 ? internalPages[currentPageIndex] : null
  const previousPage = currentPageIndex > 0 ? internalPages[currentPageIndex - 1] : null
  const nextPage =
    currentPageIndex >= 0 && currentPageIndex < internalPages.length - 1 ? internalPages[currentPageIndex + 1] : null
  const breadcrumbs: Array<{ label: string; href?: string }> = [{ label: "Docs", href: "/docs" }]
  if (currentPage && currentPage.href !== "/docs") {
    breadcrumbs.push({ label: currentPage.group }, { label: currentPage.title })
  }

  return (
    <div className="sticky inset-0 top-(--header-height) z-40 ps-0! lg:container">
      <SidebarProvider>
        <div className="right-0 left-0 flex h-full w-full">
          <Sidebar
            className="bg-background border-r md:sticky md:top-(--header-height) md:bottom-auto md:h-[calc(100svh-var(--header-height))]"
            side="left"
          >
            <SidebarContent className="gap-1 px-3 py-6">
              {sidebarItems.map((group) => (
                <SidebarGroup key={group.title} className="py-1">
                  <SidebarGroupLabel className="text-foreground/70 text-xs font-semibold tracking-wide uppercase">
                    {group.title}
                  </SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {group.items.map((item) => {
                        const Icon = item.icon
                        const isActive = pathname === item.href
                        const external = isExternal(item.href)

                        return (
                          <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                              asChild
                              isActive={isActive}
                              className="text-muted-foreground hover:text-foreground data-[active=true]:bg-primary/10 dark:data-[active=true]:bg-primary/15 data-[active=true]:text-primary"
                            >
                              <Link
                                href={item.href}
                                aria-current={isActive ? "page" : undefined}
                                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                              >
                                <Icon />
                                <span>{item.title}</span>
                                {external && (
                                  <>
                                    <ArrowUpRight className="ml-auto opacity-60" aria-hidden="true" />
                                    <span className="sr-only">(opens in a new tab)</span>
                                  </>
                                )}
                              </Link>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        )
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              ))}
            </SidebarContent>
          </Sidebar>
          <SidebarInset className="w-full min-w-0 flex-1">
            <div className="flex h-full w-full min-w-0 flex-col">
              <div className="bg-background/95 supports-backdrop-filter:bg-background/80 flex h-12 w-full shrink-0 items-center gap-2 border-b px-4 backdrop-blur-sm sm:px-6 lg:px-10">
                <SidebarTrigger className="-ml-1 lg:hidden" />
                <div className="bg-border h-4 w-px lg:hidden" aria-hidden="true" />
                <Breadcrumb className="min-w-0 flex-1">
                  <BreadcrumbList className="flex-nowrap">
                    {breadcrumbs.map((crumb, index) => {
                      const isLast = index === breadcrumbs.length - 1
                      return (
                        <Fragment key={`${index}-${crumb.label}`}>
                          {index > 0 && <BreadcrumbSeparator className="hidden sm:block" />}
                          <BreadcrumbItem className={isLast ? "min-w-0" : "hidden shrink-0 sm:inline-flex"}>
                            {isLast ? (
                              <BreadcrumbPage className="truncate font-medium">{crumb.label}</BreadcrumbPage>
                            ) : crumb.href ? (
                              <BreadcrumbLink asChild>
                                <Link href={crumb.href}>{crumb.label}</Link>
                              </BreadcrumbLink>
                            ) : (
                              crumb.label
                            )}
                          </BreadcrumbItem>
                        </Fragment>
                      )
                    })}
                  </BreadcrumbList>
                </Breadcrumb>
              </div>
              <div className="flex w-full min-w-0 gap-12 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
                <div className="w-full min-w-0 flex-1">
                  <div id="docs-content" className="min-w-0">
                    {children}
                  </div>

                  {(previousPage || nextPage) && (
                    <nav
                      aria-label="Previous and next page"
                      className="mt-12 grid max-w-3xl gap-3 border-t pt-6 sm:grid-cols-2"
                    >
                      {previousPage ? (
                        <Link
                          href={previousPage.href}
                          className="group hover:border-primary/50 hover:bg-accent/50 flex items-center gap-3 rounded-lg border p-4 transition-colors"
                        >
                          <ChevronLeft className="text-muted-foreground group-hover:text-primary size-4 shrink-0 transition-colors" />
                          <span className="min-w-0">
                            <span className="text-muted-foreground block text-xs">Previous</span>
                            <span className="block truncate font-medium">{previousPage.title}</span>
                          </span>
                        </Link>
                      ) : (
                        <span className="hidden sm:block" />
                      )}
                      {nextPage && (
                        <Link
                          href={nextPage.href}
                          className="group hover:border-primary/50 hover:bg-accent/50 flex items-center justify-end gap-3 rounded-lg border p-4 text-right transition-colors"
                        >
                          <span className="min-w-0">
                            <span className="text-muted-foreground block text-xs">Next</span>
                            <span className="block truncate font-medium">{nextPage.title}</span>
                          </span>
                          <ChevronRight className="text-muted-foreground group-hover:text-primary size-4 shrink-0 transition-colors" />
                        </Link>
                      )}
                    </nav>
                  )}
                </div>
                <OnThisPage containerId="docs-content" />
              </div>
            </div>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </div>
  )
}
