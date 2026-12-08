import RegistrySkeleton from "@/components/registry/registry-skeleton"
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="container mx-auto space-y-8 px-4 py-8 sm:py-10">
      <span role="status" className="sr-only">
        Loading…
      </span>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full space-y-3">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-5 w-full max-w-xl" />
        </div>
        <Skeleton className="h-9 w-36 shrink-0" />
      </div>
      <Skeleton className="h-[10.5rem] w-full rounded-xl sm:h-[7.5rem]" />
      <Skeleton className="h-5 w-24" />
      <RegistrySkeleton count={9} />
    </div>
  )
}
