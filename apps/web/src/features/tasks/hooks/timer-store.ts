import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { safeLocalStateStorage } from '@/shared/lib/web-storage'

interface TimerState {
  taskId: string | null
  startedAt: number | null
  elapsed: number
  isRunning: boolean
  start: (taskId: string, serverStartedAt?: number) => void
  pause: () => void
  resume: () => void
  stop: () => { taskId: string; hours: number } | null
  tick: () => void
  reset: () => void
}

function elapsedMsToLoggedHours(ms: number): number {
  if (ms <= 0) return 0
  return Math.max(0.01, Math.round((ms / 3600000) * 100) / 100)
}

export const useTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      taskId: null,
      startedAt: null,
      elapsed: 0,
      isRunning: false,

      start: (taskId: string, serverStartedAt?: number) => {
        const now = Date.now()
        const elapsed = serverStartedAt ? Math.max(0, now - serverStartedAt) : 0
        set({ taskId, startedAt: now, elapsed, isRunning: true })
      },

      pause: () => {
        const { startedAt, elapsed } = get()
        if (startedAt) {
          set({ elapsed: elapsed + (Date.now() - startedAt), startedAt: null, isRunning: false })
        }
      },

      resume: () => {
        set({ startedAt: Date.now(), isRunning: true })
      },

      stop: () => {
        const { taskId, startedAt, elapsed, isRunning } = get()
        if (!taskId) return null
        const total = isRunning && startedAt ? elapsed + (Date.now() - startedAt) : elapsed
        const hours = elapsedMsToLoggedHours(total)
        set({ taskId: null, startedAt: null, elapsed: 0, isRunning: false })
        return { taskId, hours }
      },

      tick: () => {
        const { startedAt, elapsed, isRunning } = get()
        if (isRunning && startedAt) {
          set({ elapsed: elapsed + (Date.now() - startedAt), startedAt: Date.now() })
        }
      },

      reset: () => {
        set({ taskId: null, startedAt: null, elapsed: 0, isRunning: false })
      },
    }),
    {
      name: 'agencyos-timer',
      storage: createJSONStorage(() => safeLocalStateStorage),
      partialize: (state) => ({
        taskId: state.taskId,
        startedAt: state.startedAt,
        elapsed: state.elapsed,
        isRunning: state.isRunning,
      }),
    },
  ),
)

export function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
