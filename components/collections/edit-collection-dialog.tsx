"use client"

import KeywordInput from "@/components/collections/keyword-input"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useSession } from "@/lib/auth-client"
import { CollectionWithItems, CollectionWithOwner } from "@/lib/collections"
import { hasCollectionProperty, hasErrorProperty } from "@/types/api"
import { Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { toast } from "sonner"

interface EditCollectionDialogProps {
  children: React.ReactNode
  collection: CollectionWithItems | CollectionWithOwner
  onUpdate?: () => void
}

export default function EditCollectionDialog({ children, collection, onUpdate }: EditCollectionDialogProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(collection.name)
  const [description, setDescription] = useState(collection.description || "")
  const [isPublic, setIsPublic] = useState(collection.isPublic)
  const [keywords, setKeywords] = useState<string[]>(collection.keywords || [])
  const [isLoading, setIsLoading] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const { data: session } = useSession()
  const router = useRouter()

  // Reset form when collection changes
  useEffect(() => {
    setName(collection.name)
    setDescription(collection.description || "")
    setIsPublic(collection.isPublic)
    setKeywords(collection.keywords || [])
  }, [collection])

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!session?.user?.id) {
      toast.error("You must be signed in to edit collections")
      return
    }

    if (!name.trim()) {
      toast.error("Collection name is required")
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch(`/api/collections/${collection.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          keywords,
          isPublic,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        const errorMessage = hasErrorProperty(error) ? error.error : "Failed to update collection"
        throw new Error(errorMessage)
      }

      const responseData = await response.json()

      if (!hasCollectionProperty(responseData)) {
        throw new Error("Invalid response format")
      }

      const { collection: updatedCollection } = responseData

      toast.success("Collection saved")
      setOpen(false)

      // Call the update callback
      if (onUpdate) {
        onUpdate()
      }

      // If the slug changed, redirect to the new URL
      if (updatedCollection.slug !== collection.slug) {
        router.push(`/collection/${updatedCollection.slug}`)
      } else {
        // Otherwise just refresh the current page
        router.refresh()
      }
    } catch (error) {
      console.error("Error updating collection:", error)
      toast.error(error instanceof Error ? error.message : "Failed to update collection")
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!session?.user?.id) {
      toast.error("You must be signed in to delete collections")
      return
    }

    if (collection.isDefault) {
      toast.error("Cannot delete default collection")
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch(`/api/collections/${collection.id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        const errorMessage = hasErrorProperty(error) ? error.error : "Failed to delete collection"
        throw new Error(errorMessage)
      }

      toast.success("Collection deleted")
      setOpen(false)

      // Redirect to collections page
      router.push("/collection")
    } catch (error) {
      console.error("Error deleting collection:", error)
      toast.error(error instanceof Error ? error.message : "Failed to delete collection")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Collection</DialogTitle>
          <DialogDescription>Update your collection details and settings.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleUpdate} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Healthcare Tools"
              maxLength={100}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this collection is about..."
              maxLength={500}
              rows={3}
            />
          </div>

          <KeywordInput keywords={keywords} onChange={setKeywords} />

          <div className="flex items-center space-x-2">
            <Switch id="public" checked={isPublic} onCheckedChange={setIsPublic} />
            <Label htmlFor="public" className="text-sm">
              Make this collection public
            </Label>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <div className="flex w-full gap-2 sm:w-auto">
              {!collection.isDefault && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setShowDeleteConfirm(true)}
                  disabled={isLoading}
                  className="gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              )}
            </div>

            <div className="flex w-full gap-2 sm:ml-auto sm:w-auto">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isLoading}>
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading || !name.trim()}>
                {isLoading ? "Updating..." : "Update Collection"}
              </Button>
            </div>
          </DialogFooter>
        </form>

        {/* Delete Confirmation Dialog */}
        {showDeleteConfirm && (
          <div className="bg-background/80 absolute inset-0 flex items-center justify-center backdrop-blur-xs">
            <div className="bg-background mx-4 max-w-sm rounded-lg border p-6">
              <h3 className="mb-2 text-lg font-semibold">Delete Collection</h3>
              <p className="text-muted-foreground mb-4">
                Are you sure you want to delete &quot;{collection.name}&quot;? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowDeleteConfirm(false)} disabled={isLoading}>
                  Cancel
                </Button>
                <Button variant="destructive" size="sm" onClick={handleDelete} disabled={isLoading}>
                  {isLoading ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
