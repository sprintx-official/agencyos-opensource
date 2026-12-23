import type { DashboardStats } from '../types'

export function UpcomingMeetingsPanel({ items }: { items: DashboardStats['upcomingMeetings'] }) {
  if (!items.length) {
    return (
      <div className="bg-white border border-border rounded-xl p-5">
        <h2 className="text-sm font-semibold text-ink mb-4">Upcoming Meetings</h2>
        <p className="text-sm text-muted py-4 text-center">No upcoming meetings</p>
      </div>
    )
  }

  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <h2 className="text-sm font-semibold text-ink mb-4">Upcoming Meetings</h2>
      <div className="space-y-3">
        {items.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm text-ink truncate" title={m.title}>
                {m.title}
              </p>
              {m.account && (
                <p className="text-xs text-muted truncate" title={m.account.name}>
                  {m.account.name}
                </p>
              )}
            </div>
            <div className="flex-shrink-0 text-xs text-muted text-right">
              <p>
                {new Date(m.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </p>
              {m.startTime && <p>{m.startTime}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
