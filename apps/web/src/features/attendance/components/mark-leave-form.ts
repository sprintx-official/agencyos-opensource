import type {
  AdminApprovedLeaveInput,
  AttendanceLeaveReason,
  LeaveHalf,
  LeaveKind,
  LeaveRequestDTO,
} from '@agencyos/types'
import { DEFAULT_POLICY, type Policy } from '@agencyos/validation'

export interface MarkLeaveFormState {
  type: AttendanceLeaveReason
  kind: LeaveKind
  half: LeaveHalf
  startDate: string
  endDate: string
  shortStart: string
  shortEnd: string
  reason: string
}

export function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(':').map(Number)
  const total = Math.min(hours * 60 + mins + minutes, 23 * 60 + 59)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function initialMarkLeaveForm(
  date: string,
  request?: LeaveRequestDTO,
  legacyType?: AttendanceLeaveReason | null,
  legacyReason?: string | null,
  rules: Policy = DEFAULT_POLICY,
): MarkLeaveFormState {
  return {
    type: request?.type ?? legacyType ?? rules.enabledLeaveTypes[0],
    kind: request?.kind ?? 'FULL_DAY',
    half: request?.half ?? 'FIRST',
    startDate: request?.startDate ?? date,
    endDate: request?.endDate ?? date,
    shortStart: request?.shortStart ?? rules.defaultShiftStart,
    shortEnd:
      request?.shortEnd ??
      addMinutes(rules.defaultShiftStart, Math.min(60, rules.shortLeaveMaxMinutes)),
    reason: request?.reason ?? legacyReason ?? '',
  }
}

export function toAdminApprovedLeaveInput(
  userId: string,
  form: MarkLeaveFormState,
): AdminApprovedLeaveInput {
  const base = {
    userId,
    type: form.type,
    kind: form.kind,
    startDate: form.startDate,
    endDate: form.kind === 'FULL_DAY' ? form.endDate : form.startDate,
    reason: form.reason.trim(),
  }
  if (form.kind === 'HALF_DAY') return { ...base, kind: 'HALF_DAY', half: form.half }
  if (form.kind === 'SHORT') {
    return {
      ...base,
      kind: 'SHORT',
      shortStart: form.shortStart,
      shortEnd: form.shortEnd,
    }
  }
  return { ...base, kind: 'FULL_DAY' }
}
