"use client"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { hasCollectionsProperty } from "@/types/api"
import { BookmarkIcon, Globe, Lock, User } from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

interface Collection {
  id: string
  name: string
  slug: string
  description: string | null
  isPublic: boolean
  owner: {
    id: string
    name: string | null
  }
  _count: {
    items: number
  }
}

interface ServerCollectionsProps {
  serverId: string
  serverName: string
}

export default function ServerCollections({ serverId, serverName }: ServerCollectionsProps) {
  const [collections, setCollections] = useState<Collection[]>([])
  const [loading, setLoading] = useState(true)

  const loadCollections = useCallback(async () => {
    try {
      const response = await fetch(`/api/collections/server/${encodeURIComponent(serverId)}`)
      if (response.ok) {
        const responseData = await response.json()
        if (hasCollectionsProperty(responseData)) {
          setCollections(responseData.collections)
        }
      }
    } catch (error) {
      console.error("Error loading collections:", error)
    } finally {
      setLoading(false)
    }
  }, [serverId])

  useEffect(() => {
    void loadCollections()
  }, [loadCollections])

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg" asChild>
            <h2>Collections</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">Loading collections...</p>
        </CardContent>
      </Card>
    )
  }

  if (collections.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg" asChild>
            <h2>
              <BookmarkIcon className="h-5 w-5" aria-hidden="true" />
              Collections
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">
            This server hasn&apos;t been added to any public collections yet.
          </p>
        </CardContent>
      </Card>
    )
  }

  const publicCollections = collections.filter((c) => c.isPublic)
  const privateCollections = collections.filter((c) => !c.isPublic)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg" asChild>
          <h2>
            <BookmarkIcon className="h-5 w-5" aria-hidden="true" />
            Collections ({collections.length})
          </h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {publicCollections.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
              <Globe className="h-4 w-4" />
              Public Collections ({publicCollections.length})
            </h3>
            <div className="space-y-2">
              {publicCollections.map((collection) => (
                <Link
                  key={collection.id}
                  href={`/collection/${collection.slug}`}
                  className="border-border/50 hover:border-border hover:bg-muted/30 block rounded-lg border p-3 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="line-clamp-1 text-sm font-medium">{collection.name}</h4>
                      {collection.description && (
                        <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">{collection.description}</p>
                      )}
                      <div className="text-muted-foreground mt-2 flex items-center gap-3 text-xs">
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          <span>{collection.owner.name || "Anonymous"}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <BookmarkIcon className="h-3 w-3" />
                          <span>
                            {collection._count.items} {collection._count.items === 1 ? "server" : "servers"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <Badge variant="default" className="shrink-0">
                      <Globe className="mr-1 h-3 w-3" />
                      Public
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {privateCollections.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-muted-foreground flex items-center gap-2 text-sm font-medium">
              <Lock className="h-4 w-4" />
              Your Private Collections ({privateCollections.length})
            </h3>
            <div className="space-y-2">
              {privateCollections.map((collection) => (
                <Link
                  key={collection.id}
                  href={`/collection/${collection.slug}`}
                  className="border-border/50 hover:border-border hover:bg-muted/30 block rounded-lg border p-3 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="line-clamp-1 text-sm font-medium">{collection.name}</h4>
                      {collection.description && (
                        <p className="text-muted-foreground mt-1 line-clamp-2 text-xs">{collection.description}</p>
                      )}
                      <div className="text-muted-foreground mt-2 flex items-center gap-1 text-xs">
                        <BookmarkIcon className="h-3 w-3" />
                        <span>
                          {collection._count.items} {collection._count.items === 1 ? "server" : "servers"}
                        </span>
                      </div>
                    </div>
                    <Badge variant="secondary" className="shrink-0">
                      <Lock className="mr-1 h-3 w-3" />
                      Private
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
