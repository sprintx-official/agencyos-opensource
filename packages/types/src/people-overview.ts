import type { UserSummary } from './user'
import type { AttendanceRecordDTO, AttendanceStatus } from './attendance'
import type { WorkDayStatusDTO } from './work-status'

export interface PeopleOverviewDayCell {
  date: string
  trackedHours: number
  workedHours: number
  benchHours: number
  leaveHours: number
  attendanceStatus: AttendanceStatus | null
  isLate: boolean
}

export interface PeopleOverviewRow {
  user: UserSummary
  trackedHours: number
  workedHours: number
  benchHours: number
  leaveHours: number
  daysPresent: number
  lateDays: number
  missedCheckouts: number
  daily: PeopleOverviewDayCell[]
}

export interface PeopleOverviewDTO {
  from: string
  to: string
  days: string[]
  rows: PeopleOverviewRow[]
}

export interface PeopleDayTimeEntry {
  id: string
  taskId: string | null
  hours: number
  description: string | null
  projectName: string | null
  deliverableName: string | null
  taskTitle: string | null
}

export interface PeopleDayDetailDTO {
  user: UserSummary
  date: string
  attendance: AttendanceRecordDTO | null
  timeEntries: PeopleDayTimeEntry[]
  workDayStatus: WorkDayStatusDTO | null
}
