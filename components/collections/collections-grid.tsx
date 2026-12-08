"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useSession } from "@/lib/auth-client"
import { CollectionWithOwner } from "@/lib/collections"
import { BookmarkIcon, Globe, Lock, Pencil } from "lucide-react"
import Link from "next/link"
import EditCollectionDialog from "./edit-collection-dialog"

interface CollectionsGridProps {
  collections: CollectionWithOwner[]
  showOwner?: boolean
  showEditButton?: boolean
}

export default function CollectionsGrid({
  collections,
  showOwner = false,
  showEditButton = false,
}: CollectionsGridProps) {
  const { data: session } = useSession()

  if (collections.length === 0) {
    return null
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {collections.map((collection) => {
        const itemCount = collection._count.items
        const canEdit = showEditButton && session?.user?.id === collection.ownerId

        return (
          <li key={collection.id} className="flex">
            <article className="group bg-card text-card-foreground hover:border-primary/40 relative flex w-full flex-col rounded-xl border p-5 shadow-xs transition-[border-color,box-shadow] hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <h3 className="group-hover:text-primary min-w-0 text-lg leading-snug font-semibold wrap-anywhere transition-colors">
                  <Link
                    href={`/collection/${collection.slug}`}
                    className="focus-visible:after:ring-ring line-clamp-2 after:absolute after:inset-0 after:rounded-xl focus-visible:outline-hidden focus-visible:after:ring-2"
                  >
                    {collection.name}
                  </Link>
                </h3>
                {canEdit && (
                  <EditCollectionDialog collection={collection} onUpdate={() => window.location.reload()}>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="relative z-10 -mt-1 -mr-2 size-8 shrink-0"
                      aria-label={`Edit ${collection.name}`}
                    >
                      <Pencil className="size-4" />
                    </Button>
                  </EditCollectionDialog>
                )}
              </div>

              {showOwner && collection.owner && (
                <p className="text-muted-foreground mt-1 text-sm">by {collection.owner.name || "Anonymous"}</p>
              )}

              {collection.description && (
                <p className="text-muted-foreground mt-3 line-clamp-2 text-sm leading-relaxed">
                  {collection.description}
                </p>
              )}

              {collection.keywords && collection.keywords.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Keywords">
                  {collection.keywords.slice(0, 3).map((keyword) => (
                    <li key={keyword}>
                      <Badge variant="secondary" className="font-medium">
                        {keyword}
                      </Badge>
                    </li>
                  ))}
                  {collection.keywords.length > 3 && (
                    <li>
                      <Badge variant="outline">+{collection.keywords.length - 3}</Badge>
                    </li>
                  )}
                </ul>
              )}

              <div className="text-muted-foreground mt-auto flex items-center gap-4 pt-5 text-sm">
                <span className="flex items-center gap-1.5">
                  <BookmarkIcon className="size-4" aria-hidden="true" />
                  {itemCount} {itemCount === 1 ? "server" : "servers"}
                </span>
                <span className="flex items-center gap-1.5">
                  {collection.isPublic ? (
                    <Globe className="size-4" aria-hidden="true" />
                  ) : (
                    <Lock className="size-4" aria-hidden="true" />
                  )}
                  {collection.isPublic ? "Public" : "Private"}
                </span>
                {collection.isDefault && (
                  <Badge variant="outline" className="ml-auto">
                    Default
                  </Badge>
                )}
              </div>
            </article>
          </li>
        )
      })}
    </ul>
  )
}
