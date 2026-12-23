import { Prisma } from '@prisma/client'
import { isBdEquivalent, type CalendarItem } from '@agencyos/types'
import { roleWhereClause } from '../meetings/meetings.service'
import { prisma } from '../../shared/lib/prisma'
import type { UserRole } from '@agencyos/types'

export async function fetchMeetings(
  userId: string,
  role: UserRole,
  start: Date,
  end: Date,
  showCompleted: boolean,
  assignedTo: 'me' | 'all',
  projectId?: string,
): Promise<CalendarItem[]> {
  const andConditions: Prisma.MeetingWhereInput[] = []

  if (projectId) andConditions.push({ projectId })

  if (isBdEquivalent(role)) {
    andConditions.push(roleWhereClause(userId, role))
  } else if (role === 'BUILDER') {
    andConditions.push({ attendees: { some: { userId } } })
  }

  if (assignedTo === 'me' && !projectId) {
    andConditions.push({ OR: [{ createdById: userId }, { attendees: { some: { userId } } }] })
  }

  if (!showCompleted) {
    andConditions.push({ endTime: { gte: new Date() } })
  }

  const where: Prisma.MeetingWhereInput = {
    deletedAt: null,
    OR: [
      { startTime: { gte: start, lte: end } },
      { endTime: { gte: start, lte: end } },
      { startTime: { lte: start }, endTime: { gte: end } },
    ],
    ...(andConditions.length > 0 ? { AND: andConditions } : {}),
  }

  const meetingSelect = {
    id: true,
    title: true,
    startTime: true,
    endTime: true,
    meetingLink: true,
    scheduleId: true,
    project: { select: { name: true } },
    account: { select: { name: true } },
    createdBy: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
  } satisfies Prisma.MeetingSelect

  const meetings = await prisma.meeting.findMany({
    where,
    select: meetingSelect,
    orderBy: { startTime: 'asc' },
  })

  type MeetingRow = Prisma.MeetingGetPayload<{ select: typeof meetingSelect }>

  return meetings.map((m: MeetingRow) => ({
    id: `meeting-${m.id}`,
    source: 'meeting' as const,
    title: m.title,
    startTime: m.startTime.toISOString(),
    endTime: m.endTime.toISOString(),
    isAllDay: false,
    sourceId: m.id,
    projectName: m.project?.name ?? null,
    accountName: m.account?.name ?? null,
    assignedTo: m.createdBy,
    isCompleted: m.endTime < new Date(),
    meetingLink: m.meetingLink,
    scheduleId: m.scheduleId,
    description: null,
  }))
}
