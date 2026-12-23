import { addDaysDateOnly, formatDateOnly } from '@/shared/lib/date-only'
import type {
  AttendanceLeaveReason,
  LeaveKind,
  LeavePeriodDTO,
  LeaveStage,
  LeaveStatus,
} from '../types'

export const TYPE_LABEL: Record<AttendanceLeaveReason, string> = {
  SICK: 'Sick',
  CASUAL: 'Casual',
  ANNUAL: 'Annual',
  OTHER: 'Other',
}

export const KIND_LABEL: Record<LeaveKind, string> = {
  FULL_DAY: 'Full day',
  HALF_DAY: 'Half day',
  SHORT: 'Short leave',
}

export const STATUS_LABEL: Record<LeaveStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
}

export const STATUS_TONE: Record<LeaveStatus, string> = {
  PENDING: 'bg-tag-amber/20 text-tag-amber-text',
  APPROVED: 'bg-tag-green/15 text-tag-green-text',
  REJECTED: 'bg-tag-red/15 text-tag-red-text',
  CANCELLED: 'bg-warm text-muted',
}

export const STAGE_LABEL: Record<LeaveStage, string> = {
  AWAITING_MANAGER: 'Awaiting manager',
  AWAITING_HR: 'Awaiting HR',
}

export const STAGE_TONE: Record<LeaveStage, string> = {
  AWAITING_MANAGER: 'bg-tag-amber/20 text-tag-amber-text',
  AWAITING_HR: 'bg-tag-blue/15 text-tag-blue-text',
}

export function dateRangeLabel(start: string, end: string): string {
  if (start === end)
    return new Date(start + 'T00:00:00').toLocaleDateString([], { month: 'short', day: 'numeric' })
  const s = new Date(start + 'T00:00:00').toLocaleDateString([], { month: 'short', day: 'numeric' })
  const e = new Date(end + 'T00:00:00').toLocaleDateString([], { month: 'short', day: 'numeric' })
  return `${s} – ${e}`
}

export function leavePeriodLabel(period: LeavePeriodDTO): string {
  const options = { year: 'numeric', month: 'short', day: 'numeric' } as const
  const end = addDaysDateOnly(period.nextPeriodStart, -1)
  return `${formatDateOnly(period.periodStart, options)} – ${formatDateOnly(end, options)}`
}
