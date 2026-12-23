import type {
  AdminApprovedLeaveInput,
  AttendanceLeaveReason,
  LeaveHalf,
  LeaveKind,
  LeaveRequestDTO,
} from '@agencyos/types'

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

export function initialMarkLeaveForm(
  date: string,
  request?: LeaveRequestDTO,
  legacyType?: AttendanceLeaveReason | null,
  legacyReason?: string | null,
): MarkLeaveFormState {
  return {
    type: request?.type ?? legacyType ?? 'SICK',
    kind: request?.kind ?? 'FULL_DAY',
    half: request?.half ?? 'FIRST',
    startDate: request?.startDate ?? date,
    endDate: request?.endDate ?? date,
    shortStart: request?.shortStart ?? '09:00',
    shortEnd: request?.shortEnd ?? '10:00',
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
