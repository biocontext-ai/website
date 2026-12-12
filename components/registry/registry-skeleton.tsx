import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

interface RegistrySkeletonProps {
  count?: number
}

export default function RegistrySkeleton({ count = 18 }: RegistrySkeletonProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5" aria-hidden>
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index} className="flex h-full flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="size-6 rounded-md" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
          <div className="flex gap-1.5">
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-12 rounded-full" />
          </div>
          <div className="mt-auto flex items-center gap-3 border-t pt-3">
            <Skeleton className="h-3.5 w-14" />
            <Skeleton className="h-3.5 w-16" />
            <Skeleton className="ml-auto h-3.5 w-10" />
          </div>
        </Card>
      ))}
    </div>
  )
}
