import { Link } from 'react-router'
import { deliverableStatusColors } from '@/shared/lib/constants'
import { getAvatarColor, getInitials } from '@/shared/lib/utils'
import { daysUntil } from '@/shared/components/checklist/helpers'
import type { DeliverableDTO } from '../types'

function formatDue(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function DeliverableRow({ item }: { item: DeliverableDTO }) {
  const status = deliverableStatusColors[item.status] ?? deliverableStatusColors.PENDING
  const isClosed = item.status === 'COMPLETED' || item.status === 'CANCELLED'

  const days = item.dueDate && !isClosed ? daysUntil(item.dueDate) : null
  const isToday = days === 0

  let countdownLabel: string | null = null
  let countdownClass = 'text-tag-green-text'
  if (days !== null && days !== 0) {
    if (days < 0) {
      countdownLabel = `${Math.abs(days)}d overdue`
      countdownClass = 'text-tag-red-text'
    } else {
      countdownLabel = `${days}d`
      if (days <= 3) countdownClass = 'text-tag-red-text'
      else if (days <= 7) countdownClass = 'text-tag-amber-text'
    }
  }

  const avatarSeed = item.account?.name ?? item.project.name
  const subtitle = [item.account?.name, item.project.name].filter(Boolean).join(' · ')

  return (
    <Link
      to={`/projects/${item.project.id}?tab=Deliverables`}
      className="flex items-center gap-3 px-5 py-3 border-b border-border last:border-b-0 no-underline text-ink hover:bg-warm transition-colors"
    >
      <div className="w-14 shrink-0 text-center">
        {countdownLabel && (
          <p className={`text-sm font-semibold leading-tight ${countdownClass}`}>
            {countdownLabel}
          </p>
        )}
        {item.dueDate && (
          <p className="text-[11px] text-muted leading-tight">{formatDue(item.dueDate)}</p>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium truncate" title={item.title}>
          {item.title}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
          <span
            className={`w-5 h-5 rounded-md flex items-center justify-center text-[9px] font-semibold shrink-0 ${getAvatarColor(avatarSeed)}`}
          >
            {getInitials(avatarSeed)}
          </span>
          {subtitle && <p className="text-xs text-muted truncate">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isToday && (
          <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-tag-red text-tag-red-text">
            Today
          </span>
        )}
        <span
          className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${status.bg} ${status.text}`}
        >
          {status.label}
        </span>
      </div>
    </Link>
  )
}
