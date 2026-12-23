import type {
  AttendanceRecordDTO,
  AttendanceHolidayDay,
  YearlyAttendanceDay,
  YearlyAttendanceLeave,
  YearlyAttendanceMonth,
  YearlyAttendanceSummary,
} from '@agencyos/types'
import { LEAVE_KIND_DAYS } from '@agencyos/types'
import { buildMonthlyAttendance } from './attendance.monthly'

interface YearlyLeaveInput extends YearlyAttendanceLeave {
  startDate: string
  endDate: string
}

interface YearlyInput {
  year: number
  today: string
  joiningDate: string | null
  shift: { startTime: string; endTime: string; workingDays: number[] } | null
  records: AttendanceRecordDTO[]
  leaves: YearlyLeaveInput[]
  holidays?: (AttendanceHolidayDay & { date: string })[]
}

function emptySummary(): YearlyAttendanceSummary {
  return {
    holidays: 0,
    casual: 0,
    sick: 0,
    annual: 0,
    other: 0,
    unpaid: 0,
    halfDay: 0,
    shortLeave: 0,
    totalLeave: 0,
    workedDays: 0,
    late: 0,
    absent: 0,
    missedCheckouts: 0,
  }
}

function legacyLeave(record: AttendanceRecordDTO | null): YearlyAttendanceLeave | null {
  if (!record || (!record.leaveReason && record.status !== 'ON_LEAVE')) return null
  return {
    type: record.leaveReason,
    kind: record.leaveKind ?? 'FULL_DAY',
    isUnpaid: false,
    reason: record.leaveNote ?? '',
    half: null,
    shortStart: null,
    shortEnd: null,
  }
}

function summarizeDay(
  summary: YearlyAttendanceSummary,
  day: YearlyAttendanceDay,
  todayForSummary: string,
) {
  if (day.notEmployed) return
  if (day.record?.checkedInAt || (day.record?.totals.netMs ?? 0) > 0) {
    summary.workedDays++
    if (day.record?.isLate && day.holiday?.days !== 1) summary.late++
  }
  if (day.record?.status === 'MISSED_CHECKOUT') summary.missedCheckouts++
  if (day.scheduled) summary.holidays += day.holiday?.days ?? 0
  if (day.state === 'ABSENT') summary.absent++
  if (day.state === 'HALF_HOLIDAY' && day.date < todayForSummary && day.scheduled)
    summary.absent += 0.5
  if (!day.leave) return
  const { kind, type, isUnpaid } = day.leave
  const weight = LEAVE_KIND_DAYS[kind]
  summary.totalLeave += weight
  if (kind === 'HALF_DAY') summary.halfDay += weight
  if (kind === 'SHORT') summary.shortLeave += weight
  else {
    const key = (type ?? 'OTHER').toLowerCase() as 'casual' | 'sick' | 'annual' | 'other'
    summary[key] += weight
  }
  if (isUnpaid) summary.unpaid += weight
}

export function buildYearlyAttendance(input: YearlyInput) {
  const { year, today, joiningDate, shift, records, leaves, holidays = [] } = input
  const summary = emptySummary()
  const months: YearlyAttendanceMonth[] = []
  for (let index = 1; index <= 12; index++) {
    const month = `${year}-${String(index).padStart(2, '0')}`
    const monthRecords = records.filter((record) => record.date.startsWith(`${month}-`))
    const calculated = buildMonthlyAttendance({
      month,
      today,
      shift,
      records: monthRecords,
      holidays,
    })
    const monthSummary = emptySummary()
    const days = calculated.heatmap.map((day): YearlyAttendanceDay => {
      const notEmployed = joiningDate !== null && day.date < joiningDate
      const approved = leaves.find(
        (leave) => leave.startDate <= day.date && leave.endDate >= day.date,
      )
      const leave = notEmployed ? null : (approved ?? legacyLeave(day.record))
      const result: YearlyAttendanceDay = {
        ...day,
        state: notEmployed ? 'OFF_DAY' : leave ? 'LEAVE' : day.state,
        scheduled: !notEmployed && day.scheduled,
        holiday: notEmployed ? null : day.holiday,
        notEmployed,
        leave,
      }
      summarizeDay(monthSummary, result, today)
      return result
    })
    for (const key of Object.keys(summary) as (keyof YearlyAttendanceSummary)[]) {
      summary[key] += monthSummary[key]
    }
    months.push({ month, days, summary: monthSummary })
  }
  return { months, summary }
}
