import type { AttendanceRecordDTO } from '../types'

export { shiftTimeLabel } from './date-helpers'

export function timeLabel(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function fmtHours(ms: number): string {
  if (ms <= 0) return '—'
  const total = Math.round(ms / 60_000)
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${h}h ${String(m).padStart(2, '0')}m`
}

export function dateLabel(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export const STATUS_LABEL: Record<AttendanceRecordDTO['status'], string> = {
  OPEN: 'In progress',
  CLOSED: 'Closed',
  MISSED_CHECKOUT: 'Missed checkout',
  NO_SHOW: 'No show',
  ON_LEAVE: 'On leave',
}

export const STATUS_TONE: Record<AttendanceRecordDTO['status'], string> = {
  OPEN: 'bg-tag-blue/15 text-tag-blue-text',
  CLOSED: 'bg-tag-green/15 text-tag-green-text',
  MISSED_CHECKOUT: 'bg-tag-amber/20 text-tag-amber-text',
  NO_SHOW: 'bg-tag-red/15 text-tag-red-text',
  ON_LEAVE: 'bg-tag-amber/20 text-tag-amber-text',
}

export const LEAVE_LABEL: Record<NonNullable<AttendanceRecordDTO['leaveReason']>, string> = {
  SICK: 'Sick',
  CASUAL: 'Casual',
  ANNUAL: 'Annual',
  OTHER: 'Other',
}
