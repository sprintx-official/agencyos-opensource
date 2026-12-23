import { daysUntil } from '@/shared/components/checklist/helpers'
import type { DashboardStats } from '../types'

export function UpcomingDeadlinesPanel({ items }: { items: DashboardStats['upcomingDeadlines'] }) {
  if (!items.length) {
    return (
      <div className="bg-white border border-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-ink mb-4">Upcoming Deadlines</h2>
        <p className="text-sm text-muted py-4 text-center">No upcoming deadlines</p>
      </div>
    )
  }

  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <h2 className="text-sm font-semibold text-ink mb-4">Upcoming Deadlines</h2>
      <div className="space-y-3">
        {items.map((item) => {
          const days = daysUntil(item.endDate)
          let badgeClass = 'bg-green-50 text-green-700'
          if (days <= 3) badgeClass = 'bg-red-50 text-red-700'
          else if (days <= 7) badgeClass = 'bg-amber-50 text-amber-700'

          const dayLabel =
            days < 0
              ? `${Math.abs(days)}d overdue`
              : days === 0
                ? 'Today'
                : days === 1
                  ? 'Tomorrow'
                  : `${days}d left`

          return (
            <div key={item.id} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm text-ink truncate" title={item.name}>
                  {item.name}
                </p>
                {item.project && (
                  <p className="text-xs text-muted truncate" title={item.project.name}>
                    {item.project.name}
                  </p>
                )}
              </div>
              <span
                className={`flex-shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${badgeClass}`}
              >
                {dayLabel}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
