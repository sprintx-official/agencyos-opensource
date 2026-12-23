import { Prisma, CalendarEventType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { emptyToNull } from '../../shared/lib/utils'
import { logger } from '../../shared/lib/logger'
import {
  eventDetailInclude,
  uniqueAssignees,
  normalizeCalendarEvent,
  validateCalendarAssignees,
} from './calendar.assignees'
import {
  parseSourcesFilter,
  fetchInterviews,
  fetchDeliverables,
  fetchTasks,
} from './calendar.sources'
import { fetchMeetings } from './calendar-meetings'
import type { UserRole } from '@agencyos/types'
import type { CalendarItem } from '@agencyos/types'

interface TimelineParams {
  userId: string
  role: UserRole
  start: string
  end: string
  sources?: string
  projectId?: string
  assignedTo: 'me' | 'all'
  showCompleted: boolean
}

export async function getTimeline(params: TimelineParams): Promise<CalendarItem[]> {
  const { userId, role, start, end, projectId, assignedTo, showCompleted } = params
  const sourceFilter = parseSourcesFilter(params.sources)
  const startDate = new Date(start)
  const endDate = new Date(end)

  const labeled: { label: string; promise: Promise<CalendarItem[]> }[] = []

  if (sourceFilter.has('meeting')) {
    labeled.push({
      label: 'meetings',
      promise: fetchMeetings(
        userId,
        role,
        startDate,
        endDate,
        showCompleted,
        assignedTo,
        projectId,
      ),
    })
  }
  if (
    sourceFilter.has('deliverable_real_deadline') ||
    sourceFilter.has('deliverable_internal_deadline')
  ) {
    labeled.push({
      label: 'deliverables',
      promise: fetchDeliverables(
        userId,
        role,
        startDate,
        endDate,
        showCompleted,
        sourceFilter,
        assignedTo,
        projectId,
      ),
    })
  }
  if (sourceFilter.has('task')) {
    labeled.push({
      label: 'tasks',
      promise: fetchTasks(userId, role, startDate, endDate, assignedTo, showCompleted, projectId),
    })
  }
  if (!projectId && (sourceFilter.has('reminder') || sourceFilter.has('time_block'))) {
    labeled.push({
      label: 'calendarEvents',
      promise: fetchCalendarEvents(
        userId,
        role,
        startDate,
        endDate,
        showCompleted,
        sourceFilter,
        assignedTo,
      ),
    })
  }
  if (!projectId && sourceFilter.has('interview')) {
    labeled.push({
      label: 'interviews',
      promise: fetchInterviews(userId, role, startDate, endDate, showCompleted, assignedTo),
    })
  }

  const results = await Promise.allSettled(labeled.map((l) => l.promise))
  const items: CalendarItem[] = []

  for (let i = 0; i < results.length; i++) {
    const result = results[i]
    if (result.status === 'fulfilled') {
      items.push(...result.value)
    } else {
      logger.error({ err: result.reason, source: labeled[i].label }, 'Calendar source query failed')
    }
  }

  items.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
  return items
}

async function fetchCalendarEvents(
  userId: string,
  role: UserRole,
  start: Date,
  end: Date,
  showCompleted: boolean,
  sourceFilter: Set<string>,
  assignedTo: 'me' | 'all',
): Promise<CalendarItem[]> {
  const typeFilter: CalendarEventType[] = []
  if (sourceFilter.has('reminder')) typeFilter.push(CalendarEventType.REMINDER)
  if (sourceFilter.has('time_block')) typeFilter.push(CalendarEventType.TIME_BLOCK)

  if (typeFilter.length === 0) return []

  const andConditions: Prisma.CalendarEventWhereInput[] = []
  if (role !== 'OWNER' || assignedTo === 'me') {
    andConditions.push({ OR: [{ createdById: userId }, { assignees: { some: { userId } } }] })
  }

  const where: Prisma.CalendarEventWhereInput = {
    deletedAt: null,
    type: { in: typeFilter },
    OR: [
      { startTime: { gte: start, lte: end } },
      { endTime: { gte: start, lte: end } },
      { startTime: { lte: start }, endTime: { gte: end } },
    ],
    ...(andConditions.length > 0 ? { AND: andConditions } : {}),
  }

  const eventInclude = {
    createdBy: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
  } satisfies Prisma.CalendarEventInclude

  const events = await prisma.calendarEvent.findMany({
    where,
    include: eventInclude,
    orderBy: { startTime: 'asc' },
  })

  type CalendarEventRow = Prisma.CalendarEventGetPayload<{ include: typeof eventInclude }>

  return events.map((e: CalendarEventRow) => ({
    id: `cal-${e.id}`,
    source: (e.type === 'REMINDER' ? 'reminder' : 'time_block') as CalendarItem['source'],
    title: e.title,
    startTime: e.startTime.toISOString(),
    endTime: e.endTime.toISOString(),
    isAllDay: e.isAllDay,
    sourceId: e.id,
    projectName: null,
    accountName: null,
    assignedTo: e.createdBy,
    isCompleted: e.endTime < new Date(),
    meetingLink: null,
    description: e.description,
  }))
}

export async function createCalendarEvent(body: Record<string, unknown>, createdById: string) {
  const cleaned = emptyToNull(body, ['description']) as Record<string, unknown>
  const assigneeIds = uniqueAssignees(cleaned.assigneeIds)
  delete cleaned.assigneeIds
  await validateCalendarAssignees(assigneeIds, cleaned.type === CalendarEventType.REMINDER)
  cleaned.startTime = new Date(cleaned.startTime as string | number | Date)
  cleaned.endTime = new Date(cleaned.endTime as string | number | Date)

  const event = await prisma.calendarEvent.create({
    data: {
      ...(cleaned as unknown as Prisma.CalendarEventUncheckedCreateInput),
      createdById,
      assignees: { create: assigneeIds.map((userId) => ({ userId })) },
    },
    include: eventDetailInclude,
  })
  return normalizeCalendarEvent(event)
}

export async function updateCalendarEvent(
  id: string,
  body: Record<string, unknown>,
  currentType?: CalendarEventType,
) {
  const cleaned = emptyToNull(body, ['description']) as Record<string, unknown>
  const hasAssignees = Array.isArray(cleaned.assigneeIds)
  const rawAssigneeIds = cleaned.assigneeIds
  delete cleaned.assigneeIds
  if (cleaned.startTime) cleaned.startTime = new Date(cleaned.startTime as string | number | Date)
  if (cleaned.endTime) cleaned.endTime = new Date(cleaned.endTime as string | number | Date)

  const data = cleaned as unknown as Prisma.CalendarEventUncheckedUpdateInput
  if (hasAssignees) {
    const assigneeIds = uniqueAssignees(rawAssigneeIds)
    const effectiveType = cleaned.type ?? currentType
    await validateCalendarAssignees(assigneeIds, effectiveType === CalendarEventType.REMINDER)
    data.assignees = { deleteMany: {}, create: assigneeIds.map((userId) => ({ userId })) }
  } else if (cleaned.startTime || cleaned.type) {
    data.assignees = {
      updateMany: { where: {}, data: { reminderNotifiedAt: null } },
    }
  }

  const event = await prisma.calendarEvent.update({
    where: { id },
    data,
    include: eventDetailInclude,
  })
  return normalizeCalendarEvent(event)
}

export async function softDeleteCalendarEvent(id: string) {
  return prisma.calendarEvent.update({
    where: { id },
    data: { deletedAt: new Date() },
  })
}

export async function findCalendarEvent(id: string, userId: string, role: UserRole) {
  const where: Prisma.CalendarEventWhereInput = { id, deletedAt: null }
  if (role !== 'OWNER') {
    where.OR = [{ createdById: userId }, { assignees: { some: { userId } } }]
  }
  const event = await prisma.calendarEvent.findFirst({ where, include: eventDetailInclude })
  return event ? normalizeCalendarEvent(event) : null
}
