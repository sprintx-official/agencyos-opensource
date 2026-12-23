import type { TaskInfo } from './types'

type DurationFields = Pick<TaskInfo, 'createdAt' | 'completedAt'>

export function taskDurationMs(task: DurationFields, now: number = Date.now()): number {
  const startedAt = new Date(task.createdAt).getTime()
  const endedAt = task.completedAt ? new Date(task.completedAt).getTime() : now
  if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) return 0
  return Math.max(endedAt - startedAt, 0)
}

export function formatTaskDuration(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000)
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m`
}

export function taskDurationLabel(task: DurationFields, now?: number): string {
  return formatTaskDuration(taskDurationMs(task, now))
}
