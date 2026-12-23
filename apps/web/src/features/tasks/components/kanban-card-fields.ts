import type { SyntheticEvent } from 'react'
import { formatDateOnly, toDateOnly } from '@/shared/lib/date-only'

export type TaskPatch = Record<string, unknown>
export type Editor =
  | 'assignee'
  | 'priority'
  | 'startDate'
  | 'dueDate'
  | 'project'
  | 'deliverable'
  | 'tags'
  | null
export type MenuPosition = { left: number; top: number }

export const inputClass =
  'w-full rounded-md border border-border bg-white px-2 py-1 text-xs text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/15'

export function stop(event: SyntheticEvent) {
  event.stopPropagation()
}

export function formatKanbanDate(value: string | null): string {
  if (!value) return 'No date'
  return formatDateOnly(value)
}

export function toDateInputValue(value: string | null): string {
  return toDateOnly(value)
}

export function parseTimeEstimate(value: string): number | null {
  const parsed = Number(value)
  return value.trim() && Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}
