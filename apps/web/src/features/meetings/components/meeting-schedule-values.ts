import type { MeetingScheduleExceptionInfo, MeetingScheduleInfo, MeetingType } from '../types'
import { DEFAULT_POLICY, type Policy } from '@agencyos/validation'

// Meeting schedules count Sunday as 0; the company rule uses ISO weekdays.
export function scheduleWorkingDays(rules: Policy): number[] {
  return rules.workingDays.map((day) => day % 7).sort((a, b) => a - b)
}

export const scheduleDayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export interface NewMeetingRecurrence {
  workingDays: number[] | null
  endDate: string
  timezone: string
  teamIds: string[]
  agendaText: string
  sessionLabel: string
}

export function getInitialMeetingRecurrence(rules: Policy = DEFAULT_POLICY): NewMeetingRecurrence {
  return {
    workingDays: null,
    endDate: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || rules.timezone,
    teamIds: [],
    agendaText: '',
    sessionLabel: '',
  }
}

export function getMeetingRepeatDays(recurrence: NewMeetingRecurrence, startTime: string) {
  if (recurrence.workingDays) return recurrence.workingDays
  const weekday = new Date(`${startTime.slice(0, 10)}T00:00:00Z`).getUTCDay()
  return Number.isNaN(weekday) ? [] : [weekday]
}

export function summarizeMeetingRecurrence(
  schedule: Pick<MeetingScheduleInfo, 'workingDays' | 'startTimeLocal' | 'timezone' | 'endDate'>,
): string {
  const days = schedule.workingDays.map((day) => scheduleDayLabels[day]).join(', ')
  const ending = schedule.endDate
    ? `Through ${new Date(`${schedule.endDate}T00:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })}`
    : 'No end date'
  return `Every ${days} at ${schedule.startTimeLocal} (${schedule.timezone}) · ${ending}`
}

export function getRepeatingMeetingValues(
  meeting: { title: string; meetingType: MeetingType; startTime: string; endTime: string },
  recurrence: NewMeetingRecurrence,
  participantUserIds: string[],
): MeetingScheduleFormValues {
  const start = new Date(`${meeting.startTime}Z`)
  const end = new Date(`${meeting.endTime}Z`)
  return {
    ...recurrence,
    title: meeting.title,
    meetingType: meeting.meetingType,
    startDate: meeting.startTime.slice(0, 10),
    startTimeLocal: meeting.startTime.slice(11, 16),
    durationMinutes: String((end.getTime() - start.getTime()) / 60_000),
    workingDays: getMeetingRepeatDays(recurrence, meeting.startTime),
    participantUserIds,
    isActive: true,
  }
}

export interface MeetingScheduleFormValues {
  title: string
  meetingType: MeetingType
  sessionLabel: string
  agendaText: string
  timezone: string
  startDate: string
  endDate: string
  startTimeLocal: string
  durationMinutes: string
  workingDays: number[]
  teamIds: string[]
  participantUserIds: string[]
  isActive: boolean
}

export interface MeetingSchedulePayload {
  title: string
  meetingType: MeetingType
  sessionLabel: string | null
  agendaText: string | null
  timezone: string
  startDate: string
  endDate: string | null
  startTimeLocal: string
  durationMinutes: number
  workingDays: number[]
  teamId: string | null
  teamIds: string[]
  participantUserIds: string[]
  isActive: boolean
}

export interface MonthDayInfo {
  date: string
  dayOfMonth: number
  weekday: number
  isWeekend: boolean
  isToday: boolean
}

interface GroupedScheduleExceptions {
  global: MeetingScheduleExceptionInfo[]
  schedule: MeetingScheduleExceptionInfo[]
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function formatDateParts(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`
}

function parseLocalMonth(month: string): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(month)
  if (!match) throw new Error('Invalid month')

  const year = Number(match[1])
  const monthNumber = Number(match[2])
  if (monthNumber < 1 || monthNumber > 12) throw new Error('Invalid month')
  return { year, month: monthNumber }
}

function isLocalDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.toISOString().slice(0, 10) === value
}

function nullableTrimmedValue(value: string): string | null {
  const trimmed = value.trim()
  return trimmed || null
}

function getCurrentLocalDate(now = new Date()): string {
  return formatDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

export function getCurrentMonthValue(now = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`
}

export function getMonthDays(
  month: string,
  today = getCurrentLocalDate(),
  rules: Policy = DEFAULT_POLICY,
): MonthDayInfo[] {
  const parts = parseLocalMonth(month)
  const daysInMonth = new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate()

  return Array.from({ length: daysInMonth }, (_, index) => {
    const dayOfMonth = index + 1
    const date = formatDateParts(parts.year, parts.month, dayOfMonth)
    const weekday = new Date(Date.UTC(parts.year, parts.month - 1, dayOfMonth)).getUTCDay()

    return {
      date,
      dayOfMonth,
      weekday,
      isWeekend: !rules.workingDays.includes(weekday || 7),
      isToday: date === today,
    }
  })
}

export function shiftMonth(month: string, delta: number): string {
  const parts = parseLocalMonth(month)
  const date = new Date(Date.UTC(parts.year, parts.month - 1 + delta, 1))
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}`
}

export function groupScheduleExceptionsByDate(
  exceptions: MeetingScheduleExceptionInfo[],
): Record<string, GroupedScheduleExceptions> {
  return exceptions.reduce<Record<string, GroupedScheduleExceptions>>((acc, exception) => {
    acc[exception.date] ??= { global: [], schedule: [] }
    if (exception.scheduleId) acc[exception.date].schedule.push(exception)
    else acc[exception.date].global.push(exception)
    return acc
  }, {})
}

export function getInitialMeetingScheduleValues(
  schedule?: MeetingScheduleInfo | null,
  rules: Policy = DEFAULT_POLICY,
): MeetingScheduleFormValues {
  if (!schedule) {
    return {
      title: '',
      meetingType: 'TEAM_MEETING',
      sessionLabel: '',
      agendaText: '',
      timezone: rules.timezone,
      startDate: getCurrentLocalDate(),
      endDate: '',
      startTimeLocal: '11:00',
      durationMinutes: '30',
      workingDays: scheduleWorkingDays(rules),
      teamIds: [],
      participantUserIds: [],
      isActive: true,
    }
  }

  return {
    title: schedule.title,
    meetingType: schedule.meetingType,
    sessionLabel: schedule.sessionLabel ?? '',
    agendaText: schedule.agendaText ?? '',
    timezone: schedule.timezone,
    startDate: schedule.startDate,
    endDate: schedule.endDate ?? '',
    startTimeLocal: schedule.startTimeLocal,
    durationMinutes: String(schedule.durationMinutes),
    workingDays: [...schedule.workingDays].sort((a, b) => a - b),
    teamIds: schedule.teamIds?.length ? schedule.teamIds : schedule.teamId ? [schedule.teamId] : [],
    participantUserIds: schedule.participants.map((participant) => participant.userId),
    isActive: schedule.isActive,
  }
}

export function getMeetingScheduleValidationError(
  values: MeetingScheduleFormValues,
): string | null {
  if (!values.title.trim()) return 'Title is required'
  if (!values.timezone.trim()) return 'Timezone is required'
  try {
    new Intl.DateTimeFormat('en', { timeZone: values.timezone.trim() })
  } catch {
    return 'Enter a valid time zone, such as Asia/Karachi'
  }
  if (!isLocalDate(values.startDate)) return 'Start date is required'
  if (values.endDate && !isLocalDate(values.endDate)) return 'End date is invalid'
  if (values.endDate && values.endDate < values.startDate) {
    return 'End date must be on or after start date'
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(values.startTimeLocal)) {
    return 'Start time must use HH:mm'
  }

  const duration = Number(values.durationMinutes)
  if (!Number.isInteger(duration) || duration < 5 || duration > 480) {
    return 'Duration must be between 5 and 480 minutes'
  }
  if (values.workingDays.length === 0) return 'Select at least one working day'
  if (values.teamIds.length === 0 && values.participantUserIds.length === 0) {
    return 'Select a team or at least one participant'
  }
  return null
}

export function buildMeetingSchedulePayload(
  values: MeetingScheduleFormValues,
): MeetingSchedulePayload {
  const validationError = getMeetingScheduleValidationError(values)
  if (validationError) throw new Error(validationError)

  return {
    title: values.title.trim(),
    meetingType: values.meetingType,
    sessionLabel: nullableTrimmedValue(values.sessionLabel),
    agendaText: nullableTrimmedValue(values.agendaText),
    timezone: values.timezone.trim(),
    startDate: values.startDate,
    endDate: nullableTrimmedValue(values.endDate),
    startTimeLocal: values.startTimeLocal,
    durationMinutes: Number(values.durationMinutes),
    workingDays: [...new Set(values.workingDays)].sort((a, b) => a - b),
    teamId: values.teamIds?.[0] ?? null,
    teamIds: [...new Set(values.teamIds ?? [])],
    participantUserIds: values.participantUserIds,
    isActive: values.isActive,
  }
}

export function canJoinScheduledMeetingWindow(
  meeting: { startTime: string; endTime: string },
  now = new Date(),
  earlyJoinMinutes = DEFAULT_POLICY.meetingEarlyJoinMinutes,
): boolean {
  const start = new Date(meeting.startTime)
  const end = new Date(meeting.endTime)
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return false
  const earlyJoinMs = earlyJoinMinutes * 60 * 1000
  return now.getTime() >= start.getTime() - earlyJoinMs && now.getTime() <= end.getTime()
}
