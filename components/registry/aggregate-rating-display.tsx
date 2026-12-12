import { AggregateRating } from "@/lib/registry"
import { ThumbsUp } from "lucide-react"

interface AggregateRatingDisplayProps {
  aggregateRating: AggregateRating
  serverName: string
}

export function AggregateRatingDisplay({ aggregateRating, serverName }: AggregateRatingDisplayProps) {
  const { netVotes, helpfulCount, unhelpfulCount, totalReviews } = aggregateRating

  if (totalReviews === 0) {
    return (
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <div className="flex items-center gap-1">
          <ThumbsUp className="size-4" aria-hidden />
          <span>No reviews yet</span>
        </div>
      </div>
    )
  }

  // Calculate a rating value for schema.org (0-100 scale based on helpfulness percentage)
  const helpfulPercentage = totalReviews > 0 ? Math.round((helpfulCount / totalReviews) * 100) : 0

  return (
    <div className="flex items-center gap-2">
      <div
        className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
        itemProp="aggregateRating"
        itemScope
        itemType="https://schema.org/AggregateRating"
      >
        <div className="flex items-center gap-1">
          <ThumbsUp className="size-4 text-green-600 dark:text-green-400" aria-hidden />
          <span className="text-sm font-medium text-green-700 dark:text-green-400">{netVotes}</span>
        </div>
        <span className="text-muted-foreground text-sm font-normal">
          ({totalReviews} review{totalReviews !== 1 ? "s" : ""}, {helpfulPercentage}% helpful)
        </span>

        {/* Schema.org metadata - hidden from users but visible to search engines */}
        <meta itemProp="ratingCount" content={totalReviews.toString()} />
        <meta itemProp="bestRating" content="100" />
        <meta itemProp="worstRating" content="0" />
        <meta itemProp="ratingValue" content={helpfulPercentage.toString()} />
        {/* Reference to the item being rated */}
        <span
          itemProp="itemReviewed"
          itemScope
          itemType="https://schema.org/SoftwareApplication"
          style={{ display: "none" }}
        >
          <meta itemProp="name" content={serverName} />
        </span>
      </div>
    </div>
  )
}
