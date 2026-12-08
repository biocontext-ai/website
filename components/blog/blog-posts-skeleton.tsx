import { Skeleton } from "@/components/ui/skeleton"

export default function BlogPostsSkeleton() {
  return (
    <div className="divide-y border-y">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="grid gap-3 py-8 sm:grid-cols-[8rem_1fr] sm:gap-8">
          <Skeleton className="h-4 w-24" />
          <div className="space-y-3">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-6 w-40" />
          </div>
        </div>
      ))}
    </div>
  )
}
