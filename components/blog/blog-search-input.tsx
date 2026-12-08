"use client"

import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

export default function BlogSearchInput() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [search, setSearch] = useState(searchParams.get("search") || "")

  useEffect(() => {
    const delayedSearch = setTimeout(() => {
      const url = new URL(window.location.href)
      if (search) {
        url.searchParams.set("search", search)
      } else {
        url.searchParams.delete("search")
      }
      url.searchParams.delete("page") // Reset to page 1 when searching
      router.push(url.toString())
    }, 500) // Debounce search

    return () => clearTimeout(delayedSearch)
  }, [search, router])

  return (
    <div className="relative">
      <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transform" />
      <Input
        placeholder="Search blog posts..."
        className="pl-10"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
    </div>
  )
}
