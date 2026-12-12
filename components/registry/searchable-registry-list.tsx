"use client"

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MCPServerWithReviewSummary } from "@/lib/registry"
import { ArrowDownUp, SearchX, X } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { type MouseEvent, useEffect, useState, useTransition } from "react"
import EmptyState from "../empty-state"
import { Button } from "../ui/button"
import FilterPills from "./filter-pills"
import RegistryList from "./registry-list"
import RegistrySkeleton from "./registry-skeleton"
import SearchInput from "./search-input"

type SortOption =
  "recommended" | "alphabetical" | "rating-desc" | "stars-desc" | "tools-desc" | "date-newest" | "date-oldest"

type PageItem = number | `ellipsis-${number}`

function getPageItems(currentPage: number, totalPages: number): PageItem[] {
  const pages = [1, currentPage - 1, currentPage, currentPage + 1, totalPages]
    .filter((page, index, all) => page >= 1 && page <= totalPages && all.indexOf(page) === index)
    .sort((a, b) => a - b)

  const items: PageItem[] = []
  pages.forEach((page, index) => {
    const previous = pages[index - 1]
    if (previous !== undefined && page - previous === 2) items.push(previous + 1)
    if (previous !== undefined && page - previous > 2) items.push(`ellipsis-${page}`)
    items.push(page)
  })
  return items
}

interface SearchableRegistryListProps {
  servers: MCPServerWithReviewSummary[]
  totalCount: number
  totalPages: number
  currentPage: number
}

export default function SearchableRegistryList({
  servers,
  totalCount,
  totalPages,
  currentPage,
}: SearchableRegistryListProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  // Initialize state from URL params
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "")
  const [sortBy, setSortBy] = useState<SortOption>((searchParams.get("sort") as SortOption) || "recommended")
  const [hasInstallation, setHasInstallation] = useState(searchParams.get("hasInstallation") === "true")
  const [isRemote, setIsRemote] = useState(searchParams.get("isRemote") === "true")
  const [isInitialMount, setIsInitialMount] = useState(true)
  const [isDebouncing, setIsDebouncing] = useState(false)

  // Update URL when search, sort, filters, or page changes
  const updateURL = (updates: {
    search?: string
    sort?: string
    page?: number
    hasInstallation?: boolean
    isRemote?: boolean
  }) => {
    const newSearchParams = new URLSearchParams(searchParams.toString())

    if (updates.search !== undefined) {
      if (updates.search) {
        newSearchParams.set("search", updates.search)
      } else {
        newSearchParams.delete("search")
      }
      // Reset to page 1 when search changes
      newSearchParams.delete("page")
    }

    if (updates.sort !== undefined) {
      if (updates.sort !== "recommended") {
        newSearchParams.set("sort", updates.sort)
      } else {
        newSearchParams.delete("sort")
      }
      // Reset to page 1 when sort changes
      newSearchParams.delete("page")
    }

    if (updates.page !== undefined) {
      if (updates.page > 1) {
        newSearchParams.set("page", updates.page.toString())
      } else {
        newSearchParams.delete("page")
      }
    }

    if (updates.hasInstallation !== undefined) {
      if (updates.hasInstallation) {
        newSearchParams.set("hasInstallation", "true")
      } else {
        newSearchParams.delete("hasInstallation")
      }
      // Reset to page 1 when filter changes
      newSearchParams.delete("page")
    }

    if (updates.isRemote !== undefined) {
      if (updates.isRemote) {
        newSearchParams.set("isRemote", "true")
      } else {
        newSearchParams.delete("isRemote")
      }
      // Reset to page 1 when filter changes
      newSearchParams.delete("page")
    }

    const newURL = `/registry${newSearchParams.toString() ? `?${newSearchParams.toString()}` : ""}`
    startTransition(() => {
      router.push(newURL, { scroll: false })
    })
  }

  // Skip initial mount for debounce
  useEffect(() => {
    setIsInitialMount(false)
  }, [])

  // Handle search input changes with debounce
  useEffect(() => {
    if (isInitialMount) return
    if (searchQuery === (searchParams.get("search") || "")) return

    // Show loading state immediately when search query changes
    setIsDebouncing(true)

    const timeoutId = setTimeout(() => {
      setIsDebouncing(false)
      updateURL({ search: searchQuery })
    }, 300)

    return () => {
      clearTimeout(timeoutId)
      setIsDebouncing(false)
    }
  }, [searchQuery]) // eslint-disable-line react-hooks/exhaustive-deps

  // Handle sort changes
  const handleSortChange = (newSort: SortOption) => {
    setSortBy(newSort)
    updateURL({ sort: newSort })
  }

  const pageHref = (page: number) => {
    const params = new URLSearchParams(searchParams.toString())
    if (page > 1) {
      params.set("page", page.toString())
    } else {
      params.delete("page")
    }
    const query = params.toString()
    return `/registry${query ? `?${query}` : ""}`
  }

  const navigateToPage = (event: MouseEvent<HTMLAnchorElement>, page: number) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    if (page < 1 || page > totalPages || page === currentPage) return
    updateURL({ page })
  }

  // Handle filter changes
  const handleToggleInstallation = () => {
    const newValue = !hasInstallation
    setHasInstallation(newValue)
    updateURL({ hasInstallation: newValue })
  }

  const handleToggleRemote = () => {
    const newValue = !isRemote
    setIsRemote(newValue)
    updateURL({ isRemote: newValue })
  }

  const hasActiveFilters = searchQuery !== "" || hasInstallation || isRemote

  const handleClearFilters = () => {
    setSearchQuery("")
    setHasInstallation(false)
    setIsRemote(false)
    updateURL({ search: "", hasInstallation: false, isRemote: false })
  }

  const isLoading = isPending || isDebouncing

  return (
    <div className="space-y-6">
      <div className="bg-card space-y-3 rounded-xl border p-3 shadow-xs sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <SearchInput value={searchQuery} onChange={setSearchQuery} />
          </div>
          <Select value={sortBy} onValueChange={handleSortChange}>
            <SelectTrigger className="data-[size=default]:h-11 sm:w-52" aria-label="Sort servers">
              <ArrowDownUp aria-hidden />
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recommended">Recommended</SelectItem>
              <SelectItem value="alphabetical">Alphabetical</SelectItem>
              <SelectItem value="rating-desc">Most helpful</SelectItem>
              <SelectItem value="stars-desc">Most GitHub stars</SelectItem>
              <SelectItem value="tools-desc">Most tools</SelectItem>
              <SelectItem value="date-newest">Newest</SelectItem>
              <SelectItem value="date-oldest">Oldest</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <FilterPills
            hasInstallation={hasInstallation}
            isRemote={isRemote}
            onToggleInstallation={handleToggleInstallation}
            onToggleRemote={handleToggleRemote}
          />
          {hasActiveFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={handleClearFilters}>
              <X aria-hidden />
              Clear filters
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-4">
        <h2 className="sr-only">MCP servers</h2>
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {isLoading ? (
            "Searching…"
          ) : (
            <>
              <span className="text-foreground font-semibold tabular-nums">{totalCount}</span>{" "}
              {totalCount === 1 ? "server" : "servers"}
            </>
          )}
        </p>
        {totalPages > 1 && (
          <p className="text-muted-foreground text-sm tabular-nums">
            Page {currentPage} of {totalPages}
          </p>
        )}
      </div>

      {isLoading ? (
        <RegistrySkeleton count={servers.length || 9} />
      ) : servers.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={
            hasActiveFilters
              ? searchQuery
                ? `No servers match “${searchQuery}”`
                : "No servers match these filters"
              : "No servers have been added yet"
          }
          description={
            hasActiveFilters
              ? "Try a broader term, or clear the filters to see every server in the registry."
              : undefined
          }
          action={
            hasActiveFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={handleClearFilters}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <RegistryList items={servers} />

          {totalPages > 1 && (
            <Pagination className="pt-4">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href={currentPage > 1 ? pageHref(currentPage - 1) : undefined}
                    aria-disabled={currentPage <= 1}
                    onClick={(event) => navigateToPage(event, currentPage - 1)}
                    className={currentPage <= 1 ? "pointer-events-none opacity-50" : undefined}
                  />
                </PaginationItem>

                <PaginationItem className="text-muted-foreground px-2 text-sm tabular-nums sm:hidden">
                  {currentPage} / {totalPages}
                </PaginationItem>

                {getPageItems(currentPage, totalPages).map((item) =>
                  typeof item === "number" ? (
                    <PaginationItem key={item} className="hidden sm:list-item">
                      <PaginationLink
                        href={pageHref(item)}
                        isActive={item === currentPage}
                        onClick={(event) => navigateToPage(event, item)}
                      >
                        {item}
                      </PaginationLink>
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={item} className="hidden sm:list-item">
                      <PaginationEllipsis />
                    </PaginationItem>
                  ),
                )}

                <PaginationItem>
                  <PaginationNext
                    href={currentPage < totalPages ? pageHref(currentPage + 1) : undefined}
                    aria-disabled={currentPage >= totalPages}
                    onClick={(event) => navigateToPage(event, currentPage + 1)}
                    className={currentPage >= totalPages ? "pointer-events-none opacity-50" : undefined}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </>
      )}
    </div>
  )
}
