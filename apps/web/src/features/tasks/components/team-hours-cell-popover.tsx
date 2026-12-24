import { useModalPortal } from '@/shared/components/modal'
import { useLocation, useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Square } from 'lucide-react'
import { toast } from 'sonner'
import type { RefObject } from 'react'
import type { TeamHoursDay } from '@agencyos/types'
import { formatHoursDuration } from '@/shared/lib/format'
import { getTimeLogTaskOptions, stopTaskTimer } from '../api'

export interface TeamHoursOpenCell {
  userId: string
  date: string
  breakdown: TeamHoursDay['breakdown']
  x: number
  y: number
}

interface TeamHoursCellPopoverProps {
  cell: TeamHoursOpenCell
  title: string
  popoverRef: RefObject<HTMLDivElement | null>
  left: number
  top: number
  onClose: () => void
}

export function TeamHoursCellPopover({
  cell,
  title,
  popoverRef,
  left,
  top,
  onClose,
}: TeamHoursCellPopoverProps) {
  const createPortal = useModalPortal(() => {
    onClose()
  })
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  const tasksQuery = useQuery({
    queryKey: ['team-hours-cell-tasks', cell.userId],
    queryFn: async () => (await getTimeLogTaskOptions(cell.userId)).data.data,
  })

  const stopTimerMutation = useMutation({
    mutationFn: ({ taskId, userId }: { taskId: string; userId: string }) =>
      stopTaskTimer(taskId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team-hours'] })
      queryClient.invalidateQueries({ queryKey: ['team-lead-dashboard', 'hours'] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Timer stopped and logged')
    },
    onError: () => toast.error('Failed to stop timer'),
  })

  const openTaskTimeLogs = (taskId: string) => {
    onClose()
    navigate(`/tasks/${taskId}`, {
      state: { backgroundLocation: location, openTimeLogs: true, timeLogDate: cell.date },
    })
  }

  return createPortal(
    <div
      ref={popoverRef}
      className="fixed z-50 w-72 bg-white border border-border rounded-md shadow-lg p-2 text-left"
      style={{ left, top }}
    >
      <p className="text-[10px] font-medium text-muted uppercase tracking-wider mb-1">{title}</p>

      {cell.breakdown.length > 0 ? (
        <div className="space-y-0.5">
          {cell.breakdown.map((b) => (
            <div key={b.projectId} className="flex items-center justify-between text-xs py-0.5">
              <span className="min-w-0 flex-1 truncate text-ink">
                {b.projectName}
                {b.isRunningTimer ? <span className="ml-1 text-muted">(running)</span> : null}
              </span>
              <span className="ml-2 text-muted tabular-nums">{formatHoursDuration(b.hours)}</span>
              <div className="ml-1 flex shrink-0 items-center gap-0.5">
                {b.taskId ? (
                  <button
                    type="button"
                    title="Add or edit time on this task"
                    onClick={() => openTaskTimeLogs(b.taskId!)}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-warm hover:text-ink"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                ) : null}
                {b.isRunningTimer && b.taskId && b.userId ? (
                  <button
                    data-manage="tasks"
                    type="button"
                    title="Stop and log timer"
                    onClick={() =>
                      stopTimerMutation.mutate({ taskId: b.taskId!, userId: b.userId! })
                    }
                    disabled={stopTimerMutation.isPending}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-warm hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Square className="h-3 w-3 fill-current" />
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded border border-dashed border-border px-2 py-3 text-center text-xs text-muted">
          No time logged for this day
        </p>
      )}

      <div className="mt-2 border-t border-border pt-2">
        <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted">
          Add time to task
        </p>
        {tasksQuery.isLoading ? (
          <p className="px-2 py-2 text-xs text-muted">Loading tasks...</p>
        ) : (tasksQuery.data ?? []).length === 0 ? (
          <p className="px-2 py-2 text-xs text-muted">No assigned tasks found</p>
        ) : (
          <div className="max-h-44 overflow-y-auto">
            {(tasksQuery.data ?? []).slice(0, 8).map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => openTaskTimeLogs(task.id)}
                className="block w-full cursor-pointer rounded px-2 py-1.5 text-left text-xs hover:bg-warm"
              >
                <span className="block truncate font-medium text-ink">{task.title}</span>
                <span className="block truncate text-muted">
                  {task.project?.name ?? task.account?.name ?? 'No project'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
