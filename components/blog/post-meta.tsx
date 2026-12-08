import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { format } from "date-fns"

interface PostDates {
  publishedAt: Date | string | null
  createdAt: Date | string
}

export function getPostDate(post: PostDates): Date {
  return new Date(post.publishedAt ?? post.createdAt)
}

export function getReadingTime(content: string): number {
  return Math.max(1, Math.ceil(content.trim().split(/\s+/).length / 200))
}

export function PostDate({ post, pattern = "MMM d, yyyy" }: { post: PostDates; pattern?: string }) {
  const date = getPostDate(post)
  return <time dateTime={date.toISOString()}>{format(date, pattern)}</time>
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

export function AuthorAvatar({
  name,
  image,
  className,
}: {
  name: string | null
  image: string | null
  className?: string
}) {
  return (
    <Avatar className={cn("size-10", className)}>
      {image && <AvatarImage src={image} alt="" />}
      <AvatarFallback className="text-muted-foreground text-xs font-medium">
        {name ? initials(name) : "BC"}
      </AvatarFallback>
    </Avatar>
  )
}
