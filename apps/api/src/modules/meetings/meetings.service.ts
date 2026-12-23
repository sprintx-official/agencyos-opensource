import { prisma } from '../../shared/lib/prisma'
import { isBdEquivalent } from '@agencyos/types'
import { touchAccountActivity } from '../accounts/account-activity.service'
import { USER_SELECT } from '../../shared/lib/prisma-selects'
import { emptyToNull } from '../../shared/lib/utils'
import { nudgeIfProject } from '../project-chat/context-nudge.service'

export function roleWhereClause(userId: string, role: string) {
  if (role === 'OWNER') return {}
  if (role === 'BD_MANAGER') {
    return {
      OR: [
        { accountId: { not: null } },
        { projectId: { not: null } },
        { createdById: userId },
        { attendees: { some: { userId } } },
      ],
    }
  }
  if (isBdEquivalent(role)) {
    return { OR: [{ createdById: userId }, { attendees: { some: { userId } } }] }
  }
  if (role === 'HR') {
    return { OR: [{ createdById: userId }, { attendees: { some: { userId } } }] }
  }
  return { attendees: { some: { userId } } }
}

export const meetingInclude = {
  project: { select: { id: true, name: true } },
  account: { select: { id: true, name: true } },
  schedule: {
    select: {
      agendaText: true,
      createdById: true,
      workingDays: true,
      startTimeLocal: true,
      timezone: true,
      endDate: true,
      isActive: true,
    },
  },
  createdBy: { select: USER_SELECT },
  attendees: {
    include: {
      user: { select: USER_SELECT },
      accountContact: { select: { id: true, name: true, email: true } },
    },
  },
  actionItems: {
    include: {
      assignedTo: { select: USER_SELECT },
    },
  },
}

export function sanitizeDbText(value: string): string {
  return value.replaceAll('\u0000', '')
}

function coerceMeetingDates(data: Record<string, unknown>): void {
  for (const key of ['startTime', 'endTime']) {
    if (data[key]) data[key] = new Date(data[key] as string)
  }
}

function sanitizeMeetingTextFields(data: Record<string, unknown>): void {
  for (const key of [
    'title',
    'meetingLink',
    'recordingLink',
    'transcript',
    'keyOutcomes',
    'agendaText',
    'notes',
  ]) {
    const value = data[key]
    if (typeof value === 'string') data[key] = sanitizeDbText(value)
  }
}

interface MeetingAttendeeInput {
  userId?: string
  accountContactId?: string
  externalName?: string
}

function normalizeMeetingAttendees(input: unknown): MeetingAttendeeInput[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const attendees: MeetingAttendeeInput[] = []

  for (const value of input) {
    if (!value || typeof value !== 'object') continue
    const attendee = value as MeetingAttendeeInput
    const externalName = attendee.externalName?.trim()
    const normalized = attendee.userId
      ? { key: `user:${attendee.userId}`, value: { userId: attendee.userId } }
      : attendee.accountContactId
        ? {
            key: `contact:${attendee.accountContactId}`,
            value: { accountContactId: attendee.accountContactId },
          }
        : externalName
          ? {
              key: `external:${externalName.toLocaleLowerCase()}`,
              value: { externalName },
            }
          : null
    if (!normalized || seen.has(normalized.key)) continue
    seen.add(normalized.key)
    attendees.push(normalized.value)
  }

  return attendees
}

function getUtcWeekRange(now: Date) {
  const day = now.getUTCDay()
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - day))
  const end = new Date(start)
  end.setUTCDate(start.getUTCDate() + 6)
  end.setUTCHours(23, 59, 59, 999)
  return { start, end }
}

export async function getMeetingStats(userId: string, role: string) {
  const now = new Date()
  const { start: weekStart, end: weekEnd } = getUtcWeekRange(now)
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const monthEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999),
  )
  const baseWhere = { deletedAt: null, ...roleWhereClause(userId, role) }

  const [thisWeek, withTranscripts, thisMonth] = await Promise.all([
    prisma.meeting.count({ where: { ...baseWhere, startTime: { gte: weekStart, lte: weekEnd } } }),
    prisma.meeting.count({ where: { ...baseWhere, transcript: { not: null } } }),
    prisma.meeting.count({
      where: { ...baseWhere, startTime: { gte: monthStart, lte: monthEnd } },
    }),
  ])

  return { thisWeek, withTranscripts, thisMonth }
}

export async function getMeetingById(id: string, userId: string, role: string) {
  return prisma.meeting.findFirst({
    where: { id, deletedAt: null, ...roleWhereClause(userId, role) },
    include: meetingInclude,
  })
}

export async function createMeeting(body: Record<string, unknown>, createdById: string) {
  const cleaned = emptyToNull(body, [
    'projectId',
    'accountId',
    'meetingLink',
    'recordingLink',
    'transcript',
    'keyOutcomes',
    'agendaText',
    'notes',
  ])

  coerceMeetingDates(cleaned)
  sanitizeMeetingTextFields(cleaned)

  const { attendees, ...meetingData } = cleaned

  const validAttendees = normalizeMeetingAttendees(attendees)

  const meeting = await prisma.meeting.create({
    data: {
      ...meetingData,
      createdById,
      ...(validAttendees.length > 0 ? { attendees: { create: validAttendees } } : {}),
    },
    include: meetingInclude,
  })

  nudgeIfProject(meeting.projectId, 'meeting', createdById)
  await touchAccountActivity(meeting.accountId)
  return meeting
}

export async function findMeetingForEdit(id: string, userId: string, role: string) {
  if (isBdEquivalent(role)) {
    return prisma.meeting.findFirst({ where: { id, deletedAt: null, createdById: userId } })
  }
  return prisma.meeting.findFirst({ where: { id, deletedAt: null } })
}

export async function updateMeeting(id: string, body: Record<string, unknown>) {
  const cleaned = emptyToNull(body, [
    'projectId',
    'accountId',
    'meetingLink',
    'recordingLink',
    'transcript',
    'keyOutcomes',
    'agendaText',
    'notes',
  ])

  const replacesAttendees = Object.prototype.hasOwnProperty.call(cleaned, 'attendees')
  const attendees = normalizeMeetingAttendees(cleaned.attendees)
  delete cleaned.attendees

  coerceMeetingDates(cleaned)
  sanitizeMeetingTextFields(cleaned)

  const meeting = await prisma.meeting.update({
    where: { id },
    data: {
      ...cleaned,
      ...(replacesAttendees ? { attendees: { deleteMany: {}, create: attendees } } : {}),
    },
    include: meetingInclude,
  })
  await touchAccountActivity(meeting.accountId)
  return meeting
}

export async function updateMeetingWorkspace(
  id: string,
  body: { agendaText?: string | null; notes?: string | null; keyOutcomes?: string | null },
) {
  const cleaned = emptyToNull(body, ['agendaText', 'notes', 'keyOutcomes'])
  sanitizeMeetingTextFields(cleaned)
  return prisma.meeting.update({
    where: { id },
    data: cleaned,
    include: meetingInclude,
  })
}

export async function startMeeting(id: string) {
  const meeting = await prisma.meeting.findUnique({ where: { id } })
  if (!meeting) return 'NOT_FOUND' as const
  if (meeting.actualStartTime)
    return prisma.meeting.findUnique({ where: { id }, include: meetingInclude })
  return prisma.meeting.update({
    where: { id },
    data: { actualStartTime: new Date(), actualEndTime: null },
    include: meetingInclude,
  })
}

export async function endMeeting(id: string) {
  const meeting = await prisma.meeting.findUnique({ where: { id } })
  if (!meeting) return 'NOT_FOUND' as const
  if (!meeting.actualStartTime) return 'NOT_STARTED' as const
  if (meeting.actualEndTime)
    return prisma.meeting.findUnique({ where: { id }, include: meetingInclude })
  return prisma.meeting.update({
    where: { id },
    data: { actualEndTime: new Date() },
    include: meetingInclude,
  })
}

export async function softDeleteMeeting(id: string) {
  return prisma.meeting.update({ where: { id }, data: { deletedAt: new Date() } })
}

export async function findMeetingBasic(id: string, userId?: string, role?: string) {
  if (userId && role) return findMeetingForEdit(id, userId, role)
  return prisma.meeting.findFirst({ where: { id, deletedAt: null } })
}
