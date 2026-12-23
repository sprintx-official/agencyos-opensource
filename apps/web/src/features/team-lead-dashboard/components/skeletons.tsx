import { Skeleton } from '@/shared/components/ui/skeleton'

export function KpiStripSkeleton() {
  return (
    <div className="flex items-stretch bg-white border border-border rounded-xl overflow-hidden">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex-1 px-5 py-3.5 border-r border-border last:border-r-0">
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="h-6 w-12 mt-2.5" />
          <Skeleton className="h-2.5 w-16 mt-2" />
        </div>
      ))}
    </div>
  )
}

export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3.5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-lg shrink-0" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-2.5 w-1/2" />
          </div>
          <Skeleton className="h-5 w-14 rounded-full shrink-0" />
        </div>
      ))}
    </div>
  )
}

export function KanbanSkeleton() {
  return (
    <div className="flex gap-4 h-[560px]">
      {Array.from({ length: 4 }).map((_, col) => (
        <div key={col} className="min-w-[260px] flex-1 flex flex-col">
          <div className="flex items-center gap-2 mb-3 px-1">
            <Skeleton className="h-5 w-20 rounded" />
            <Skeleton className="h-4 w-5" />
          </div>
          <div className="flex-1 space-y-2 rounded-lg p-2 bg-warm/40">
            {Array.from({ length: 3 }).map((_, card) => (
              <div key={card} className="bg-white border border-border rounded-xl p-3 space-y-2">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-4 w-12 rounded" />
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-24 rounded-full" />
                  <Skeleton className="h-3 w-12" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function DonutSkeleton() {
  return (
    <div className="flex items-center gap-5">
      <Skeleton className="h-24 w-24 rounded-full shrink-0" />
      <div className="flex-1 space-y-2.5">
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  )
}
