export interface MeetingAttendee {
  id: string
  userId?: string | null
  accountContactId?: string | null
  externalName?: string | null
  user?: {
    id: string
    firstName: string
    lastName: string
    role: string
    avatarUrl?: string | null
  } | null
  accountContact?: { id: string; name: string } | null
}

interface MeetingActionItem {
  id: string
  title: string
  isCompleted: boolean
  assignedToId?: string | null
  assignedTo?: {
    id: string
    firstName: string
    lastName: string
    avatarUrl?: string | null
  } | null
}

export type MeetingType =
  | 'CLIENT_CALL'
  | 'INTERNAL'
  | 'LEAD_DISCOVERY'
  | 'SPRINT_REVIEW'
  | 'OTHER'
  | 'HUDDLE'
  | 'TEAM_MEETING'
  | 'TEAM_LEAD_MEETING'
  | 'HR_MEETING'

export interface MeetingScheduleInfo {
  id: string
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
  teamIds?: string[]
  conversationId: string
  createdById: string
  isActive: boolean
  participants: Array<{ id: string; userId: string }>
  exceptions?: MeetingScheduleExceptionInfo[]
  nextOccurrence?: string | null
}

export interface MeetingScheduleExceptionInfo {
  id: string
  scheduleId: string | null
  date: string
  reason: string
  createdById: string
  createdAt: string
}

export interface MeetingInfo {
  id: string
  title: string
  startTime: string
  endTime: string
  platform: string
  meetingType: MeetingType
  meetingLink?: string | null
  recordingLink?: string | null
  transcript?: string | null
  keyOutcomes?: string | null
  agendaText?: string | null
  notes?: string | null
  actualStartTime?: string | null
  actualEndTime?: string | null
  transcriptStatus?: 'NONE' | 'PROCESSING' | 'READY' | 'FAILED' | null
  transcriptError?: string | null
  accountId?: string | null
  projectId?: string | null
  scheduleId?: string | null
  scheduleOccurrenceDate?: string | null
  scheduleOccurrenceKey?: string | null
  sessionLabel?: string | null
  huddleConversationId?: string | null
  account?: { id: string; name: string } | null
  project?: { id: string; name: string } | null
  schedule?:
    | (Pick<MeetingScheduleInfo, 'agendaText'> &
        Partial<
          Pick<
            MeetingScheduleInfo,
            'workingDays' | 'timezone' | 'startTimeLocal' | 'endDate' | 'isActive' | 'createdById'
          >
        >)
    | null
  attendees?: MeetingAttendee[]
  actionItems?: MeetingActionItem[]
  recordingStorageKey?: string | null
  recordingMimeType?: string | null
  createdById: string
  createdAt: string
}

export interface UserOption {
  id: string
  firstName: string
  lastName: string
  role: string
  status?: string
  avatarUrl?: string | null
}

export interface ClientOption {
  id: string
  name: string
}

export interface AccountContactOption {
  id: string
  name: string
  email?: string | null
  role?: string | null
  isPrimary?: boolean
}

export const platformLabels: Record<string, string> = {
  AGENCYOS: 'AgencyOS',
  ZOOM: 'Zoom',
  GOOGLE_MEET: 'Google Meet',
  TEAMS: 'Teams',
  IN_PERSON: 'In Person',
  OTHER: 'Other',
}

export const meetingTypeLabels: Record<MeetingType, string> = {
  CLIENT_CALL: 'Client Call',
  INTERNAL: 'Internal',
  LEAD_DISCOVERY: 'Lead Discovery',
  SPRINT_REVIEW: 'Sprint Review',
  OTHER: 'Other',
  HUDDLE: 'Huddle',
  TEAM_MEETING: 'Team Meeting',
  TEAM_LEAD_MEETING: 'Team Lead Meeting',
  HR_MEETING: 'HR Meeting',
}

function parseValidDate(iso: string): Date | null {
  const date = new Date(iso)
  return Number.isFinite(date.getTime()) ? date : null
}

export function formatDate(iso: string) {
  const date = parseValidDate(iso)
  if (!date) return ''

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatTime(iso: string) {
  const date = parseValidDate(iso)
  if (!date) return ''

  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatTimeRange(start: string, end: string) {
  const startLabel = formatTime(start)
  const endLabel = formatTime(end)
  if (!startLabel || !endLabel) return ''

  return `${startLabel} \u2013 ${endLabel}`
}

export function formatDuration(start: string, end: string) {
  const startDate = parseValidDate(start)
  const endDate = parseValidDate(end)
  if (!startDate || !endDate) return ''

  const diffMs = endDate.getTime() - startDate.getTime()
  const totalMin = Math.round(diffMs / 60000)
  if (totalMin <= 0) return ''
  const hours = Math.floor(totalMin / 60)
  const mins = totalMin % 60
  if (hours === 0) return `${mins} min`
  if (mins === 0) return `${hours} hr`
  return `${hours} hr ${mins} min`
}

export function isUpcoming(meeting: MeetingInfo) {
  return new Date(meeting.endTime) > new Date()
}

export function attendeeName(
  a: MeetingAttendee,
  opts: { fallback?: string; short?: boolean } = {},
): string {
  const { fallback = 'Unknown', short = false } = opts
  if (a.user) return short ? a.user.firstName : `${a.user.firstName} ${a.user.lastName}`
  if (a.accountContact) return a.accountContact.name
  return a.externalName || fallback
}

export function toLocalDatetimeValue(iso: string) {
  const d = parseValidDate(iso)
  if (!d) return ''

  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const platformOptions = Object.entries(platformLabels).map(([value, label]) => ({
  value,
  label,
}))

export const meetingTypeOptions = Object.entries(meetingTypeLabels).map(([value, label]) => ({
  value,
  label,
}))
