import { Skeleton } from '@/shared/components/ui/skeleton'

export function TaskDetailSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading task"
      className="relative flex h-full min-h-0 flex-col overflow-hidden bg-white"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-20 rounded-lg" />
          <Skeleton className="h-7 w-7 rounded-lg" />
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
          <div className="shrink-0 border-b border-border px-5 py-4 sm:px-7 lg:px-8">
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-32 rounded-full" />
              <Skeleton className="h-6 w-28 rounded-full" />
            </div>
          </div>

          <main className="min-w-0 px-5 py-5 sm:px-7 lg:px-8">
            <div className="space-y-3">
              <Skeleton className="h-4 w-full max-w-2xl" />
              <Skeleton className="h-4 w-11/12 max-w-2xl" />
              <Skeleton className="h-4 w-3/4 max-w-2xl" />
              <Skeleton className="h-40 w-full rounded-xl" />
            </div>
          </main>
        </div>

        <div className="hidden w-[320px] flex-none flex-col gap-3 border-l border-border p-5 lg:flex">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      </div>
    </div>
  )
}
