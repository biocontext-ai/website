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
import { hasCollectionProperty } from "@/types/api"
import { Collection } from "@prisma/client"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

interface CreateCollectionDialogProps {
  children: React.ReactNode
  onCollectionCreated?: (collection: Collection) => void
}

export default function CreateCollectionDialog({ children, onCollectionCreated }: CreateCollectionDialogProps) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [isPublic, setIsPublic] = useState(false)
  const [keywords, setKeywords] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)

  const { data: session } = useSession()
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!session?.user?.id) {
      toast.error("You must be signed in to create a collection")
      return
    }

    if (!name.trim()) {
      toast.error("Collection name is required")
      return
    }

    setIsLoading(true)

    try {
      const response = await fetch("/api/collections", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          keywords,
          isPublic,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to create collection")
      }

      const responseData = await response.json()

      if (!hasCollectionProperty(responseData)) {
        throw new Error("Invalid response format")
      }

      const { collection } = responseData

      toast.success("Collection created")
      setOpen(false)

      // Reset form
      setName("")
      setDescription("")
      setIsPublic(false)
      setKeywords([])

      // Call the callback to notify parent component
      onCollectionCreated?.(collection)

      // Refresh the page to show the new collection
      router.refresh()

      // window.location.reload()
    } catch (error) {
      console.error("Error creating collection:", error)
      toast.error("Could not create the collection")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create New Collection</DialogTitle>
          <DialogDescription>Create a new collection to organize your saved MCP servers.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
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

          <KeywordInput
            keywords={keywords}
            onChange={setKeywords}
            hint="Keywords help others find your public collections. You can add up to 10."
          />

          <div className="flex items-center space-x-2">
            <Switch id="public" checked={isPublic} onCheckedChange={setIsPublic} />
            <Label htmlFor="public" className="text-sm">
              Make this collection public
            </Label>
          </div>

          {isPublic && (
            <p className="text-muted-foreground text-xs">
              Public collections can be discovered and viewed by other users.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !name.trim()}>
              {isLoading ? "Creating..." : "Create Collection"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
