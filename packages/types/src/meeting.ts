export const MEETING_PLATFORMS = [
  'AGENCYOS',
  'ZOOM',
  'GOOGLE_MEET',
  'TEAMS',
  'IN_PERSON',
  'OTHER',
] as const
export type MeetingPlatform = (typeof MEETING_PLATFORMS)[number]

export const MEETING_TYPES = [
  'CLIENT_CALL',
  'INTERNAL',
  'LEAD_DISCOVERY',
  'SPRINT_REVIEW',
  'OTHER',
  'HUDDLE',
  'TEAM_MEETING',
  'TEAM_LEAD_MEETING',
  'HR_MEETING',
] as const
export type MeetingType = (typeof MEETING_TYPES)[number]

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
  teamIds: string[]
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
  platform: MeetingPlatform
  meetingLink: string | null
  recordingLink: string | null
  recordingStorageKey: string | null
  recordingMimeType?: string | null
  transcriptError?: string | null
  transcript: string | null
  keyOutcomes: string | null
  projectId: string | null
  accountId: string | null
  meetingType: MeetingType
  scheduleId?: string | null
  scheduleOccurrenceDate?: string | null
  scheduleOccurrenceKey?: string | null
  sessionLabel?: string | null
  agendaText?: string | null
  notes?: string | null
  actualStartTime?: string | null
  actualEndTime?: string | null
  huddleConversationId?: string | null
  createdById: string
  createdAt: string
  updatedAt: string
  // Relations (optional, populated by includes)
  project?: { id: string; name: string } | null
  account?: { id: string; name: string } | null
  createdBy?: { id: string; firstName: string; lastName: string }
  attendees?: MeetingAttendeeInfo[]
  actionItems?: MeetingActionItemInfo[]
}

export interface MeetingAttendeeInfo {
  id: string
  meetingId: string
  userId: string | null
  accountContactId: string | null
  externalName: string | null
  attended: boolean
  user?: { id: string; firstName: string; lastName: string } | null
  accountContact?: { id: string; name: string; email: string | null } | null
}

export interface MeetingActionItemInfo {
  id: string
  meetingId: string
  title: string
  assignedToId: string
  taskId: string | null
  isCompleted: boolean
  createdAt: string
  assignedTo?: { id: string; firstName: string; lastName: string }
}
