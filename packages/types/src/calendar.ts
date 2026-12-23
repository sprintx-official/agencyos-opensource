export type CalendarEventType = 'REMINDER' | 'TIME_BLOCK'

export const CALENDAR_ITEM_SOURCES = [
  'meeting',
  'deliverable_real_deadline',
  'deliverable_internal_deadline',
  'task',
  'reminder',
  'time_block',
  'interview',
] as const

export type CalendarItemSource = (typeof CALENDAR_ITEM_SOURCES)[number]

export interface CalendarItem {
  id: string
  source: CalendarItemSource
  title: string
  startTime: string
  endTime: string | null
  isAllDay: boolean
  sourceId: string
  projectId?: string | null
  projectName: string | null
  accountName: string | null
  assignedTo: { id: string; firstName: string; lastName: string } | null
  isCompleted: boolean
  meetingLink: string | null
  scheduleId?: string | null
  description: string | null
}

export interface CalendarEventAssignee {
  id: string
  firstName: string
  lastName: string
  avatarUrl?: string | null
}

export interface CalendarEventInfo {
  id: string
  title: string
  startTime: string
  endTime: string
  isAllDay: boolean
  type: CalendarEventType
  description: string | null
  createdById: string
  createdAt: string
  updatedAt: string
  createdBy?: { id: string; firstName: string; lastName: string }
  assignees?: CalendarEventAssignee[]
}
