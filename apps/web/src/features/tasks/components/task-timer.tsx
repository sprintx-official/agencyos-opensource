import { isTeamMember } from '@/shared/lib/role-access'
import { useEffect, useRef, type Ref } from 'react'
import { Pause, Play, Square, TimerReset } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { ActiveTaskTimerInfo } from '@agencyos/types'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { useTimerStore, formatElapsed } from '@/features/tasks/hooks/timer-store'
import { getTaskActiveTimers, startTaskTimer, stopTaskTimer } from '../api'
import { useActiveTimerTaskCheck } from '../hooks/use-task-queries'

interface TaskTimerProps {
  taskId: string
  totalLogged: number
  estimate?: number | null
  canEdit?: boolean
  disabledReason?: string | null
  onLoggedClick?: () => void
  loggedButtonRef?: Ref<HTMLButtonElement>
  compactOnDesktop?: boolean
}

export function TaskTimer({
  taskId,
  totalLogged,
  canEdit = true,
  disabledReason = null,
  onLoggedClick,
  loggedButtonRef,
  compactOnDesktop = false,
}: TaskTimerProps) {
  const queryClient = useQueryClient()
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const userId = useAuthStore((state) => state.user?.id)

  const {
    taskId: activeTaskId,
    elapsed,
    isRunning,
    start,
    stop,
    pause,
    resume,
    tick,
    reset,
  } = useTimerStore()

  const userRole = useAuthStore((s) => s.user?.role)
  const activeTimersQuery = useQuery({
    queryKey: ['task-active-timers', taskId],
    enabled: isTeamMember(userRole),
    queryFn: () => getTaskActiveTimers(taskId).then((response) => response.data.data),
  })

  const isThisTask = activeTaskId === taskId
  const isOtherTask = activeTaskId !== null && !isThisTask
  const isPaused = isThisTask && !isRunning && elapsed > 0
  const isDisabled = activeTimersQuery.isLoading || isOtherTask || !canEdit

  useEffect(() => {
    if (!activeTimersQuery.isSuccess || !userId) return
    const serverTimer = activeTimersQuery.data.find((timer) => timer.userId === userId)
    const localTimer = useTimerStore.getState()
    if (serverTimer && localTimer.taskId !== serverTimer.taskId) {
      localTimer.start(serverTimer.taskId, new Date(serverTimer.startedAt).getTime())
    } else if (!serverTimer && localTimer.taskId === taskId) {
      localTimer.reset()
    }
  }, [activeTimersQuery.data, activeTimersQuery.isSuccess, taskId, userId])

  const activeTaskCheck = useActiveTimerTaskCheck(activeTaskId, isOtherTask)

  useEffect(() => {
    const err = activeTaskCheck.error as { response?: { status?: number } } | null
    if (err?.response?.status === 404 && useTimerStore.getState().taskId === activeTaskId) {
      useTimerStore.getState().reset()
    }
  }, [activeTaskCheck.error, activeTaskId])

  const startMutation = useMutation({
    mutationFn: () => startTaskTimer(taskId),
    onSuccess: (response) => {
      start(taskId, new Date(response.data.data.startedAt).getTime())
      queryClient.invalidateQueries({ queryKey: ['task-active-timers', taskId] })
      queryClient.invalidateQueries({ queryKey: ['team-hours'] })
      queryClient.invalidateQueries({ queryKey: ['team-lead-dashboard', 'hours'] })
    },
    onError: (err) => {
      const response = (
        err as {
          response?: { status?: number; data?: { data?: ActiveTaskTimerInfo } }
        }
      ).response
      if (response?.status === 409 && response.data?.data) {
        const timer = response.data.data
        start(timer.taskId, new Date(timer.startedAt).getTime())
      }
      toast.error(extractErrorMessage(err, 'Failed to start timer'))
    },
  })

  const stopMutation = useMutation({
    mutationFn: () => stopTaskTimer(taskId),
    onSuccess: () => {
      stop()
      queryClient.invalidateQueries({ queryKey: ['task', taskId] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['task-time-entries', taskId] })
      queryClient.invalidateQueries({ queryKey: ['task-active-timers', taskId] })
      queryClient.invalidateQueries({ queryKey: ['team-hours'] })
      queryClient.invalidateQueries({ queryKey: ['team-lead-dashboard', 'hours'] })
      toast.success('Time logged')
    },
    onError: (err) => {
      const status = (err as { response?: { status?: number } }).response?.status
      if (status === 404) reset()
      toast.error(extractErrorMessage(err, 'Failed to log time'))
    },
  })

  useEffect(() => {
    if (isRunning && isThisTask) {
      intervalRef.current = setInterval(() => tick(), 1000)
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [isRunning, isThisTask, tick])

  const handleStart = () => {
    if (isOtherTask) return
    startMutation.mutate()
  }

  const handlePause = () => {
    pause()
  }

  const handleStop = () => {
    stopMutation.mutate()
  }

  const displayTime =
    isThisTask && elapsed > 0 ? formatElapsed(elapsed) : formatTrackedHours(totalLogged)

  return (
    <div className={`mb-3 px-2 py-1.5 ${compactOnDesktop ? 'lg:mb-0 lg:-ml-2 lg:py-0' : ''}`}>
      <div
        className={`flex min-h-10 items-center gap-3 ${compactOnDesktop ? 'lg:min-h-[34px]' : ''}`}
      >
        <span className="inline-flex items-center gap-1.5 text-xs text-muted lg:w-[118px] lg:flex-none">
          <TimerReset className="size-3.5" />
          Track time
        </span>

        <div data-testid="task-timer-controls" className="flex min-w-0 flex-1 items-center gap-2">
          {isRunning && isThisTask ? (
            <button
              type="button"
              aria-label="Pause timer"
              onClick={handlePause}
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-ink/65 text-white transition-opacity hover:opacity-85"
            >
              <Pause className="size-3 fill-current" />
            </button>
          ) : isPaused ? (
            <button
              type="button"
              aria-label="Resume timer"
              onClick={() => resume()}
              className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-ink/65 text-white transition-opacity hover:opacity-85"
            >
              <Play className="size-3 fill-current" />
            </button>
          ) : (
            <button
              data-manage="tasks"
              type="button"
              aria-label="Start timer"
              onClick={handleStart}
              disabled={isDisabled || startMutation.isPending}
              className={`grid size-8 shrink-0 place-items-center rounded-full text-white transition-opacity ${
                isDisabled
                  ? 'cursor-not-allowed bg-border'
                  : 'cursor-pointer bg-ink/65 hover:opacity-85'
              }`}
            >
              <Play className="size-3 fill-current" />
            </button>
          )}

          <span className="min-w-[60px] text-xs font-medium tabular-nums text-ink">
            {displayTime}
          </span>

          {onLoggedClick ? (
            <button
              data-manage="tasks"
              ref={loggedButtonRef}
              type="button"
              onClick={onLoggedClick}
              className="min-h-8 min-w-0 flex-1 cursor-pointer rounded-md px-2 text-left text-xs text-muted transition-colors hover:bg-warm hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/20"
            >
              Log time
            </button>
          ) : null}

          {(isRunning && isThisTask) || isPaused ? (
            <button
              data-manage="tasks"
              type="button"
              aria-label="Stop and log time"
              onClick={handleStop}
              disabled={stopMutation.isPending}
              className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-warm hover:text-ink"
            >
              <Square className="size-3 fill-current" />
            </button>
          ) : null}
        </div>
      </div>

      {isOtherTask ? (
        <div className="mt-1 text-[11px] text-tag-amber-text">Timer running on another task</div>
      ) : null}
      {!isOtherTask && disabledReason && !canEdit ? (
        <div className="mt-1 text-[11px] text-tag-amber-text">{disabledReason}</div>
      ) : null}
    </div>
  )
}

function formatTrackedHours(hours: number): string {
  const totalMinutes = Math.max(0, Math.round(hours * 60))
  const wholeHours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${wholeHours}h ${String(minutes).padStart(2, '0')}m`
}
