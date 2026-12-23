import type {
  AttendanceRecordDTO,
  AttendanceHolidayDay,
  TeamDailyPresenceState,
  TeamDailyRow,
  TeamDailySummary,
  UserSummary,
} from '@agencyos/types'
import { COMPANY_TZ_OFFSET_MINUTES } from './shift.service'

export interface DailyRosterRowInput {
  holiday?: AttendanceHolidayDay | null
  user: UserSummary
  department: string | null
  shiftWorkingDays: number[] | null
  record: AttendanceRecordDTO | null
}

function isoWeekday(date: string): number {
  const day = new Date(`${date}T00:00:00.000Z`).getUTCDay()
  return day === 0 ? 7 : day
}

function companyClock(now: Date): { date: string; time: string } {
  const local = new Date(now.getTime() + COMPANY_TZ_OFFSET_MINUTES * 60_000)
  return {
    date: local.toISOString().slice(0, 10),
    time: local.toISOString().slice(11, 16),
  }
}

function missingState(
  date: string,
  source: DailyRosterRowInput,
  now: Date,
): TeamDailyPresenceState {
  if (source.holiday?.days === 1) return 'ON_HOLIDAY'
  if (!source.user.shift || !source.shiftWorkingDays?.includes(isoWeekday(date))) {
    return 'UNSCHEDULED'
  }

  const current = companyClock(now)
  if (date > current.date) return 'UPCOMING_SHIFT'
  if (date < current.date) return 'OVERDUE'
  return source.user.shift.startTime > current.time ? 'UPCOMING_SHIFT' : 'OVERDUE'
}

function presenceFor(date: string, source: DailyRosterRowInput, now: Date): TeamDailyPresenceState {
  if (source.record?.status === 'NO_SHOW') return missingState(date, source, now)
  if (source.record?.checkedInAt) return 'PRESENT'
  if (source.holiday?.days === 1) return 'ON_HOLIDAY'
  if (source.record?.status === 'ON_LEAVE' || source.record?.leaveReason != null) {
    return 'ON_LEAVE'
  }
  return missingState(date, source, now)
}

export function buildDailyAttendance(
  date: string,
  sources: DailyRosterRowInput[],
  now: Date = new Date(),
): { rows: TeamDailyRow[]; summary: TeamDailySummary } {
  const rows = sources.map((source) => ({
    user: source.user,
    department: source.department,
    presence: presenceFor(date, source, now),
    record: source.record,
    holiday: source.holiday,
  }))
  const notPresentStates = new Set<TeamDailyPresenceState>([
    'UPCOMING_SHIFT',
    'OVERDUE',
    'UNSCHEDULED',
  ])
  const summary = rows.reduce<TeamDailySummary>(
    (totals, row) => {
      if (row.presence === 'PRESENT') totals.present++
      if (notPresentStates.has(row.presence)) totals.notPresent++
      if (row.presence === 'ON_LEAVE') totals.onLeave++
      if (row.presence === 'ON_HOLIDAY') totals.holidays = (totals.holidays ?? 0) + 1
      if (row.presence === 'PRESENT' && row.holiday?.days !== 1 && row.record?.isLate) totals.late++
      if (
        row.presence === 'PRESENT' &&
        row.record?.segments.some(
          (segment) => segment.endedAt === null && segment.location === 'REMOTE',
        )
      ) {
        totals.remote++
      }
      return totals
    },
    {
      totalStrength: rows.length,
      present: 0,
      notPresent: 0,
      late: 0,
      onLeave: 0,
      remote: 0,
    },
  )
  return { rows, summary }
}
