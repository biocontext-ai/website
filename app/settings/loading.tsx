import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="container mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <span role="status" className="sr-only">
        Loading…
      </span>
      <Skeleton className="mb-8 h-10 w-40" />
      <div className="space-y-6">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-40 w-full rounded-xl" />
        ))}
      </div>
    </div>
  )
}
