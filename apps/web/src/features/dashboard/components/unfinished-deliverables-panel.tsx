import { useState } from 'react'
import { Link } from 'react-router'
import { daysUntil } from '@/shared/components/checklist/helpers'
import { UserAvatar } from '@/shared/components/user-avatar'
import { deliverableStatusColors } from '@/shared/lib/constants'
import type { DashboardStats } from '../types'

const COLLAPSED_COUNT = 6

function deadlineDetails(deadline: string | null) {
  if (!deadline) return { label: 'No deadline', className: 'text-muted' }
  const days = daysUntil(deadline)
  if (days < 0) {
    return {
      label: `${Math.abs(days)}d overdue`,
      className: 'text-red-600',
    }
  }
  if (days === 0) return { label: 'Today', className: 'text-red-600' }
  if (days === 1) return { label: 'Tomorrow', className: 'text-amber-700' }
  return {
    label: `${days}d left`,
    className: days <= 7 ? 'text-amber-700' : 'text-muted',
  }
}

export function UnfinishedDeliverablesPanel({
  items,
}: {
  items: DashboardStats['unfinishedDeliverables']
}) {
  const [expanded, setExpanded] = useState(false)
  const visibleItems = expanded ? items : items.slice(0, COLLAPSED_COUNT)
  const canExpand = items.length > COLLAPSED_COUNT

  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-ink">Unfinished Deliverables</h2>
          <span className="text-[11px] font-medium text-muted bg-surface px-2 py-0.5 rounded-full">
            {items.length}
          </span>
        </div>
        {canExpand && (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="text-xs text-muted hover:text-ink transition-colors shrink-0"
          >
            {expanded ? 'Show less' : 'View all'}
          </button>
        )}
      </div>

      {!items.length ? (
        <p className="text-sm text-muted py-4 text-center">No unfinished deliverables</p>
      ) : (
        <div
          data-testid={expanded ? 'unfinished-deliverables-scroll' : undefined}
          className={expanded ? 'max-h-96 overflow-y-auto pr-1' : undefined}
        >
          <div className="divide-y divide-border">
            {visibleItems.map((item) => {
              const status = deliverableStatusColors[item.status]
              const deadline = deadlineDetails(item.internalDeadline)
              const assigneeName = item.assignedTo
                ? [item.assignedTo.firstName, item.assignedTo.lastName].filter(Boolean).join(' ')
                : ''

              return (
                <Link
                  key={item.id}
                  to={`/projects/${item.project.id}/deliverables/${item.id}`}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 rounded-md hover:bg-surface -mx-2 px-2 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink truncate" title={item.name}>
                      {item.name}
                    </p>
                    <div className="flex items-center gap-2 mt-1 min-w-0">
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full ${status.bg} ${status.text}`}
                      >
                        {status.label}
                      </span>
                      <span className="text-xs text-muted truncate" title={item.project.name}>
                        {item.project.name}
                      </span>
                    </div>
                  </div>
                  <span className={`text-xs shrink-0 ${deadline.className}`}>{deadline.label}</span>
                  {item.assignedTo && assigneeName ? (
                    <UserAvatar
                      name={assigneeName}
                      src={item.assignedTo.avatarUrl}
                      size="sm"
                      title={assigneeName}
                    />
                  ) : (
                    <span className="text-[10px] text-muted italic w-6 text-center">—</span>
                  )}
                </Link>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
