"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { hasErrorProperty } from "@/types/api"
import { Check, Loader2, ThumbsDown, ThumbsUp, Trash2, User, UserX } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

interface ReviewWithDetails {
  id: string
  name: string
  reviewBody: string
  isHelpful: boolean
  datePublished: string
  isPending: boolean
  isApproved: boolean
  author: {
    id: string
    name: string | null
    email: string
    image: string | null
  }
  mcpServer: {
    id: string
    name: string
    identifier: string
  }
}

interface AdminReviewsListProps {
  showOnlyPending?: boolean
}

const formatDate = (dateString: string) => {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(dateString))
}

export default function AdminReviewsList({ showOnlyPending = true }: AdminReviewsListProps) {
  const [reviews, setReviews] = useState<ReviewWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const router = useRouter()

  const fetchReviews = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/reviews")
      if (!response.ok) {
        throw new Error("Failed to fetch reviews")
      }
      const data = (await response.json()) as { reviews: ReviewWithDetails[] }

      let reviewsList = data.reviews || []

      if (showOnlyPending) {
        reviewsList = reviewsList.filter((review: ReviewWithDetails) => review.isPending)
      }

      setReviews(reviewsList)
    } catch (error) {
      toast.error("Could not load the reviews", { description: error instanceof Error ? error.message : undefined })
    } finally {
      setLoading(false)
    }
  }, [showOnlyPending])

  const handleReviewAction = async (reviewId: string, action: "approve" | "delete" | "delete_and_block") => {
    setActionLoading(reviewId)
    try {
      const response = await fetch("/api/admin/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          reviewId,
          action,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        const errorMessage = hasErrorProperty(errorData) ? errorData.error : "Failed to process review action"
        throw new Error(errorMessage)
      }

      const result = (await response.json()) as { message: string }

      toast.success(result.message)

      await fetchReviews()
      router.refresh()
    } catch (error) {
      toast.error("Could not update the review", { description: error instanceof Error ? error.message : undefined })
    } finally {
      setActionLoading(null)
    }
  }

  useEffect(() => {
    void fetchReviews()
  }, [fetchReviews])

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  if (reviews.length === 0) {
    return (
      <div className="py-8 text-center">
        <p className="text-muted-foreground">
          {showOnlyPending ? "No pending reviews to approve." : "No reviews found."}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {reviews.map((review) => (
        <Card key={review.id} className="border-l-4 border-l-yellow-500">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex flex-1 items-start space-x-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={review.author.image || undefined} alt={review.author.name || "User"} />
                  <AvatarFallback>
                    {review.author.name ? review.author.name.charAt(0).toUpperCase() : <User className="h-4 w-4" />}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2">
                    <p className="truncate font-medium">{review.author.name || "Anonymous User"}</p>
                    <span className="text-muted-foreground text-sm">({review.author.email})</span>
                  </div>
                  <div className="mb-2 flex items-center gap-2">
                    {review.isHelpful ? (
                      <div className="flex items-center gap-1">
                        <ThumbsUp className="h-4 w-4 text-green-500" />
                        <span className="text-sm font-medium text-green-700">Helpful</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <ThumbsDown className="h-4 w-4 text-red-500" />
                        <span className="text-sm font-medium text-red-700">Not helpful</span>
                      </div>
                    )}
                  </div>
                  <p className="text-muted-foreground text-sm">
                    For: <span className="font-medium">{review.mcpServer.name}</span>
                  </p>
                  <p className="text-muted-foreground text-xs">{formatDate(review.datePublished)}</p>
                </div>
              </div>

              {review.isPending && (
                <div className="flex shrink-0 items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleReviewAction(review.id, "approve")}
                    disabled={actionLoading === review.id}
                    className="text-green-600 hover:bg-green-50 hover:text-green-700"
                  >
                    <Check className="h-4 w-4" />
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleReviewAction(review.id, "delete")}
                    disabled={actionLoading === review.id}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleReviewAction(review.id, "delete_and_block")}
                    disabled={actionLoading === review.id}
                    className="text-red-800 hover:bg-red-100 hover:text-red-900"
                  >
                    <UserX className="h-4 w-4" />
                    Delete & Block User
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <h4 className="text-lg font-semibold">{review.name}</h4>
            <p className="text-muted-foreground leading-relaxed">{review.reviewBody}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
