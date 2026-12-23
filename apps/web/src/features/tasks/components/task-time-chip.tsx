import { useRef, useState } from 'react'
import { ChevronDown, Hourglass } from 'lucide-react'
import type { TaskStatus } from '@agencyos/types'
import { Popover } from '@/shared/components/popover'
import { KANBAN_COLUMNS } from '@/shared/lib/constants'
import type { TaskInfo } from '../types'
import { formatTaskDuration, taskDurationLabel, taskDurationMs } from '../task-duration'

const STATUS_LABELS = Object.fromEntries(
  KANBAN_COLUMNS.map((column) => [column.id, column.label]),
) as Record<TaskStatus, string>

export function TaskTimeChip({ task }: { task: TaskInfo }) {
  const [open, setOpen] = useState(false)
  const anchorRef = useRef<HTMLButtonElement>(null)
  const durations = task.statusDurations ?? []

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-label="Time on task"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-2 py-1 text-[11px] text-ink transition-colors hover:bg-warm"
      >
        <Hourglass className="size-3.5 text-muted" aria-hidden />
        <span>
          {taskDurationLabel(task)}
          {!task.completedAt && <span className="ml-1 text-muted">so far</span>}
        </span>
        <ChevronDown className="size-3 text-muted" aria-hidden />
      </button>

      {open && (
        <Popover
          anchorRef={anchorRef}
          open
          onClose={() => setOpen(false)}
          side="bottom"
          align="end"
        >
          {/* `.popover-panel` is a transparent positioning shell, so the surface lives here. */}
          <div className="min-w-[200px] rounded-xl border border-border bg-white p-2.5 shadow-xl">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
              Time in status
            </p>
            {durations.length === 0 ? (
              <p className="text-xs text-muted">No status history yet</p>
            ) : (
              <ul className="space-y-1">
                {durations.map((entry) => (
                  <li
                    key={entry.status}
                    className="flex items-center justify-between gap-4 text-xs"
                  >
                    <span className="text-muted">{STATUS_LABELS[entry.status]}</span>
                    <span className="text-ink">{formatTaskDuration(entry.ms)}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex items-center justify-between gap-4 border-t border-border pt-1.5 text-xs">
              <span className="text-muted">Total</span>
              <span className="text-ink">{formatTaskDuration(taskDurationMs(task))}</span>
            </div>
          </div>
        </Popover>
      )}
    </>
  )
}
