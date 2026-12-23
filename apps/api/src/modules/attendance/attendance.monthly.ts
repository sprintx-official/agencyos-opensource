import type {
  AttendanceRecordDTO,
  YearlyAttendanceLeave,
  AttendanceHolidayDay,
  AttendanceTotals,
  MyMonthlyLeaveBreakdown,
  TeamMonthlyDay,
  TeamMonthlyDayState,
  TeamMonthlySummary,
} from '@agencyos/types'
import { LEAVE_KIND_DAYS } from '@agencyos/types'

interface MonthlyShiftInput {
  startTime: string
  endTime: string
  workingDays: number[]
}

interface BuildMonthlyAttendanceInput {
  month: string
  today: string
  shift: MonthlyShiftInput | null
  records: AttendanceRecordDTO[]
  leaves?: (YearlyAttendanceLeave & { startDate: string; endDate: string })[]
  holidays?: (AttendanceHolidayDay & { date: string })[]
}

interface MonthlyAttendanceResult {
  heatmap: TeamMonthlyDay[]
  summary: TeamMonthlySummary
  totals: AttendanceTotals
}

function isoWeekday(date: Date): number {
  const day = date.getUTCDay()
  return day === 0 ? 7 : day
}

function dateString(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10)
}

function dayState(
  record: AttendanceRecordDTO | null,
  scheduled: boolean,
  date: string,
  today: string,
): TeamMonthlyDayState {
  if (record?.leaveReason || record?.status === 'ON_LEAVE') return 'LEAVE'
  if (record?.status === 'NO_SHOW') return 'ABSENT'
  if (record?.status === 'MISSED_CHECKOUT') return 'MISSED_CHECKOUT'
  if (record && record.totals.netMs > 0 && record.isLate) return 'LATE'
  if (record && record.totals.netMs > 0) return 'ON_TIME'
  if (!scheduled) return 'OFF_DAY'
  if (date >= today) return 'SCHEDULED'
  return 'ABSENT'
}

function emptyLeaves(): MyMonthlyLeaveBreakdown {
  return { sick: 0, casual: 0, annual: 0, other: 0, total: 0 }
}

function addLeave(leaves: MyMonthlyLeaveBreakdown, record: AttendanceRecordDTO): void {
  const key = record.leaveReason?.toLowerCase() as keyof Omit<MyMonthlyLeaveBreakdown, 'total'>
  if (key && key in leaves) leaves[key]++
  else leaves.other++
  leaves.total++
}

export function buildMonthlyAttendance({
  month,
  today,
  shift,
  records,
  holidays = [],
  leaves = [],
}: BuildMonthlyAttendanceInput): MonthlyAttendanceResult {
  const [year, monthNumber] = month.split('-').map(Number)
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const recordsByDate = new Map(records.map((record) => [record.date, record]))
  const holidaysByDate = new Map(holidays.map((holiday) => [holiday.date, holiday]))
  const totals: AttendanceTotals = { netMs: 0, breakMs: 0, officeMs: 0, remoteMs: 0 }
  const summary: TeamMonthlySummary = {
    scheduledWorkdays: 0,
    holidays: 0,
    present: 0,
    onTime: 0,
    late: 0,
    totalLateMinutes: 0,
    absent: 0,
    missedCheckouts: 0,
    leaves: emptyLeaves(),
  }
  const heatmap: TeamMonthlyDay[] = []

  for (let day = 1; day <= daysInMonth; day++) {
    const date = dateString(year, monthNumber, day)
    const scheduled =
      shift?.workingDays.includes(isoWeekday(new Date(`${date}T00:00:00Z`))) ?? false
    const record = recordsByDate.get(date) ?? null
    const grant = holidaysByDate.get(date)
    const holiday = grant ? { name: grant.name, days: grant.days } : null
    const approved = leaves.find((leave) => leave.startDate <= date && leave.endDate >= date)
    const leave = approved
      ? {
          type: approved.type,
          kind: approved.kind,
          isUnpaid: approved.isUnpaid,
          reason: approved.reason,
          half: approved.half,
          shortStart: approved.shortStart,
          shortEnd: approved.shortEnd,
        }
      : null
    const baseState = leave ? 'LEAVE' : dayState(record, scheduled, date, today)
    const holidayDays = holiday?.days ?? 0
    const state =
      holiday && (baseState === 'ABSENT' || baseState === 'SCHEDULED' || baseState === 'OFF_DAY')
        ? holidayDays === 1
          ? 'HOLIDAY'
          : 'HALF_HOLIDAY'
        : baseState

    if (scheduled) {
      summary.scheduledWorkdays += 1 - holidayDays
      summary.holidays = (summary.holidays ?? 0) + holidayDays
    }
    if (baseState === 'ABSENT') summary.absent += 1 - holidayDays

    if (leave && scheduled) {
      const weight = LEAVE_KIND_DAYS[leave.kind]
      const key = leave.type?.toLowerCase() as keyof Omit<MyMonthlyLeaveBreakdown, 'total'>
      if (key && key in summary.leaves) summary.leaves[key] += weight
      else summary.leaves.other += weight
      summary.leaves.total += weight
    }
    if (record) {
      totals.netMs += record.totals.netMs
      totals.breakMs += record.totals.breakMs
      totals.officeMs += record.totals.officeMs
      totals.remoteMs += record.totals.remoteMs

      if (!leave && (record.leaveReason || record.status === 'ON_LEAVE'))
        addLeave(summary.leaves, record)
      if (record.status === 'MISSED_CHECKOUT') summary.missedCheckouts++
      if (record.totals.netMs > 0) {
        summary.present++
        if (record.isLate && holidayDays !== 1) {
          summary.late++
          summary.totalLateMinutes += record.lateMinutes
        } else {
          summary.onTime++
        }
      }
    }

    heatmap.push({
      date,
      holiday,
      leave,
      netMs: record?.totals.netMs ?? 0,
      officeMs: record?.totals.officeMs ?? 0,
      remoteMs: record?.totals.remoteMs ?? 0,
      status: record?.status ?? null,
      leaveReason: record?.leaveReason ?? null,
      onBreak: record?.breaks.some((item) => item.endedAt === null) ?? false,
      openLocation: record?.segments.find((item) => item.endedAt === null)?.location ?? null,
      scheduled,
      state,
      expectedStart: record?.expectedStart ?? (scheduled ? (shift?.startTime ?? null) : null),
      expectedEnd: record?.expectedEnd ?? (scheduled ? (shift?.endTime ?? null) : null),
      record,
    })
  }

  return { heatmap, summary, totals }
}
