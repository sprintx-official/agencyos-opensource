export function DashboardSkeleton() {
  return (
    <div className="mt-5">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-24 bg-white border border-border rounded-xl p-4 animate-pulse">
            <div className="h-3 w-2/3 bg-warm rounded" />
            <div className="h-7 w-1/2 bg-warm rounded mt-3" />
          </div>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 h-80 bg-white border border-border rounded-xl animate-pulse" />
        <div className="h-80 bg-white border border-border rounded-xl animate-pulse" />
      </div>
    </div>
  )
}
