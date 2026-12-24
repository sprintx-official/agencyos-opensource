import { Square } from 'lucide-react'
import type { ActiveTaskTimerInfo } from '@agencyos/types'
import { formatHours } from '../tasks.utils'
import { initials, userName } from './task-time-entry-utils'

interface TaskActiveTimersSectionProps {
  timers: ActiveTaskTimerInfo[]
  isStopping: boolean
  onStop: (userId: string) => void
}

function activeTimerHours(timer: ActiveTaskTimerInfo) {
  return formatHours(Math.max(0.01, (Date.now() - new Date(timer.startedAt).getTime()) / 3_600_000))
}

export function TaskActiveTimersSection({
  timers,
  isStopping,
  onStop,
}: TaskActiveTimersSectionProps) {
  if (timers.length === 0) return null

  return (
    <div className="mb-3">
      <h3 className="mb-2 text-sm font-medium text-muted">Running Timers</h3>
      <div className="space-y-2">
        {timers.map((timer) => (
          <div
            key={timer.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-warm/30 p-2.5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
                {initials(timer.user)}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-ink">{userName(timer.user)}</div>
                <div className="truncate text-xs text-muted">
                  Since{' '}
                  {new Date(timer.startedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-sm font-semibold tabular-nums text-ink">
                {activeTimerHours(timer)}
              </span>
              <button
                data-manage="tasks"
                type="button"
                title="Stop and log timer"
                onClick={() => onStop(timer.userId)}
                disabled={isStopping}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-ink text-white hover:opacity-90 disabled:cursor-not-allowed disabled:bg-border"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
