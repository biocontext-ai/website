import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="container mx-auto px-4 py-8 sm:py-12">
      <span role="status" className="sr-only">
        Loading…
      </span>
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex justify-between">
          <Skeleton className="h-5 w-48" />
        </div>
        <div className="mb-10 space-y-4 border-b pb-8">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-2/3" />
          <div className="flex items-center gap-3 pt-2">
            <Skeleton className="size-10 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-44" />
            </div>
          </div>
        </div>
        <div className="space-y-3">
          {Array.from({ length: 10 }, (_, index) => (
            <Skeleton key={index} className="h-4 w-full" />
          ))}
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  )
}
