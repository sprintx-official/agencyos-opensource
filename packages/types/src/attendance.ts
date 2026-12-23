import type { UserSummary } from './user'
import type { LeaveHalf, LeaveKind } from './leaves'

export type AttendanceLocation = 'OFFICE' | 'REMOTE'
export type AttendanceStatus = 'OPEN' | 'CLOSED' | 'MISSED_CHECKOUT' | 'NO_SHOW' | 'ON_LEAVE'
export type AttendanceLeaveReason = 'SICK' | 'CASUAL' | 'ANNUAL' | 'OTHER'

export interface AttendanceSegmentDTO {
  id: string
  location: AttendanceLocation
  startedAt: string
  endedAt: string | null
}

export interface AttendanceBreakDTO {
  id: string
  startedAt: string
  endedAt: string | null
}

export interface AttendanceTotals {
  netMs: number
  breakMs: number
  officeMs: number
  remoteMs: number
}

export interface AttendanceRecordDTO {
  id: string
  userId: string
  date: string
  status: AttendanceStatus
  checkedInAt: string | null
  checkedOutAt: string | null
  leaveReason: AttendanceLeaveReason | null
  leaveNote: string | null
  leaveKind?: LeaveKind | null
  note: string | null
  segments: AttendanceSegmentDTO[]
  breaks: AttendanceBreakDTO[]
  totals: AttendanceTotals
  expectedStart: string | null
  expectedEnd: string | null
  graceMinutesApplied: number | null
  isLate: boolean
  lateMinutes: number
}

export type TeamDailyPresenceState =
  | 'PRESENT'
  | 'UPCOMING_SHIFT'
  | 'OVERDUE'
  | 'UNSCHEDULED'
  | 'ON_HOLIDAY'
  | 'ON_LEAVE'

export type ChatAttendanceStatus = 'PRESENT' | 'ABSENT' | 'ON_BREAK' | 'ON_LEAVE'

export interface TeamDailySummary {
  holidays?: number
  totalStrength: number
  present: number
  notPresent: number
  late: number
  onLeave: number
  remote: number
}

export interface TeamDailyRow {
  holiday?: AttendanceHolidayDay | null
  user: UserSummary
  department: string | null
  presence: TeamDailyPresenceState
  record: AttendanceRecordDTO | null
}
export interface TeamDailyDTO {
  date: string
  summary: TeamDailySummary
  rows: TeamDailyRow[]
}

export interface TeamWeeklyDayCell {
  date: string
  netMs: number
  officeMs: number
  remoteMs: number
  status: AttendanceStatus | null
  leaveReason: AttendanceLeaveReason | null
  onBreak?: boolean
  openLocation?: AttendanceLocation | null
}
export interface TeamWeeklyUser {
  user: UserSummary
  days: TeamWeeklyDayCell[]
  totals: { netMs: number; officeMs: number; remoteMs: number }
}
export interface TeamWeeklyDTO {
  weekStart: string
  users: TeamWeeklyUser[]
}

export type TeamMonthlyDayState =
  | 'ON_TIME'
  | 'LATE'
  | 'LEAVE'
  | 'ABSENT'
  | 'MISSED_CHECKOUT'
  | 'OFF_DAY'
  | 'SCHEDULED'
  | 'HOLIDAY'
  | 'HALF_HOLIDAY'

export interface AttendanceHoliday {
  id: string
  name: string
  date: string
  days: 0.5 | 1
  userIds: string[]
}

export type AttendanceHolidayDay = Pick<AttendanceHoliday, 'name' | 'days'>

export interface TeamMonthlyDay {
  leave?: YearlyAttendanceLeave | null
  holiday?: AttendanceHolidayDay | null
  date: string
  netMs: number
  officeMs: number
  remoteMs: number
  status: AttendanceStatus | null
  leaveReason: AttendanceLeaveReason | null
  onBreak?: boolean
  openLocation?: AttendanceLocation | null
  scheduled: boolean
  state: TeamMonthlyDayState
  expectedStart: string | null
  expectedEnd: string | null
  record: AttendanceRecordDTO | null
}

export interface TeamMonthlySummary {
  holidays?: number
  scheduledWorkdays: number
  present: number
  onTime: number
  late: number
  totalLateMinutes: number
  absent: number
  missedCheckouts: number
  leaves: MyMonthlyLeaveBreakdown
}

export interface TeamMonthlyUser {
  employeeCode?: string | null
  user: UserSummary
  daysPresent: number
  workdaysInMonth: number
  totals: { netMs: number; officeMs: number; remoteMs: number; breakMs: number }
  missedCheckouts: number
  summary: TeamMonthlySummary
  heatmap: TeamMonthlyDay[]
}
export interface TeamMonthlyDTO {
  month: string
  users: TeamMonthlyUser[]
}

export interface MyMonthlyLeaveBreakdown {
  sick: number
  casual: number
  annual: number
  other: number
  total: number
}

export interface MyMonthlyStats {
  onTime: number
  late: number
  noShow: number
  leaves: MyMonthlyLeaveBreakdown
  workingDays: number
}

export interface MyMonthlyAttendanceDTO {
  month: string
  records: AttendanceRecordDTO[]
  stats: MyMonthlyStats
}

export interface MyWeeklyAttendanceDTO {
  weekStart: string
  records: AttendanceRecordDTO[]
  stats: MyMonthlyStats
}

export interface YearlyAttendanceLeave {
  type: AttendanceLeaveReason | null
  kind: LeaveKind
  isUnpaid: boolean
  reason: string
  half: LeaveHalf | null
  shortStart: string | null
  shortEnd: string | null
}

export interface YearlyAttendanceDay extends TeamMonthlyDay {
  notEmployed: boolean
  leave: YearlyAttendanceLeave | null
}

export interface YearlyAttendanceSummary {
  holidays: number
  casual: number
  sick: number
  annual: number
  other: number
  unpaid: number
  halfDay: number
  shortLeave: number
  totalLeave: number
  workedDays: number
  late: number
  absent: number
  missedCheckouts: number
}

export interface YearlyAttendanceMonth {
  month: string
  days: YearlyAttendanceDay[]
  summary: YearlyAttendanceSummary
}

export interface YearlyAttendanceDTO {
  year: number
  user: UserSummary
  joiningDate: string | null
  hasShift: boolean
  months: YearlyAttendanceMonth[]
  summary: YearlyAttendanceSummary
}
