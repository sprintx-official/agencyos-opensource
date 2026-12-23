import { useNavigate, useLocation, Link } from 'react-router'
import { OctagonAlert } from 'lucide-react'
import type { DashboardStats } from '../types'

function relativeTime(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diffMs = now - then
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'Just now'
  if (diffMin < 60) return `${diffMin} min ago`
  const diffHrs = Math.floor(diffMin / 60)
  if (diffHrs < 24) return `${diffHrs} hr${diffHrs > 1 ? 's' : ''} ago`
  const diffDays = Math.floor(diffHrs / 24)
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const STATUS_LABEL: Record<'PENDING' | 'IN_PROGRESS' | 'RESOLVED', string> = {
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
}

const STATUS_CLASS: Record<'PENDING' | 'IN_PROGRESS' | 'RESOLVED', string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  IN_PROGRESS: 'bg-blue-50 text-blue-700',
  RESOLVED: 'bg-green-50 text-green-700',
}

export function RecentBlockersPanel({ items }: { items: DashboardStats['recentBlockers'] }) {
  const navigate = useNavigate()
  const location = useLocation()

  if (!items.length) {
    return (
      <div className="bg-white border border-border rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-ink">Recent Blockers</h2>
          <Link to="/blockers" className="text-xs text-muted hover:text-ink transition-colors">
            View all
          </Link>
        </div>
        <p className="text-sm text-muted py-4 text-center">No recent blockers</p>
      </div>
    )
  }

  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-ink">Recent Blockers</h2>
        <Link to="/blockers" className="text-xs text-muted hover:text-ink transition-colors">
          View all
        </Link>
      </div>
      <div className="space-y-3">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() =>
              navigate(`/blockers/${item.id}`, { state: { backgroundLocation: location } })
            }
            className="w-full text-left flex items-start gap-2 -mx-2 px-2 py-1.5 rounded-md hover:bg-surface transition-colors"
          >
            <OctagonAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-ink truncate" title={item.title}>
                {item.title}
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                {item.project && (
                  <span className="text-xs text-muted truncate" title={item.project.name}>
                    {item.project.name}
                  </span>
                )}
                <span className="text-xs text-muted">{relativeTime(item.createdAt)}</span>
              </div>
            </div>
            <span
              className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${STATUS_CLASS[item.status]}`}
            >
              {STATUS_LABEL[item.status]}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
