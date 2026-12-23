import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { isBdEquivalent, type CalendarItem } from '@agencyos/types'
import type { UserRole } from '@agencyos/types'

const VALID_SOURCES: Set<string> = new Set([
  'meeting',
  'deliverable_real_deadline',
  'deliverable_internal_deadline',
  'task',
  'reminder',
  'time_block',
  'interview',
])

export function parseSourcesFilter(sources?: string): Set<string> {
  if (!sources) return VALID_SOURCES
  const parsed = sources.split(',').filter((s) => VALID_SOURCES.has(s.trim()))
  return parsed.length > 0 ? new Set(parsed) : VALID_SOURCES
}

export async function fetchInterviews(
  userId: string,
  role: UserRole,
  start: Date,
  end: Date,
  showCompleted: boolean,
  assignedTo: 'me' | 'all',
): Promise<CalendarItem[]> {
  const where: Prisma.InterviewWhereInput = {
    deletedAt: null,
    candidate: { deletedAt: null },
    scheduledAt: { gte: start, lt: end },
    status: showCompleted ? { not: 'CANCELLED' } : { notIn: ['CANCELLED', 'COMPLETED'] },
  }

  if (isBdEquivalent(role) || role === 'BUILDER') {
    where.interviewerId = userId
  } else if (assignedTo === 'me') {
    where.OR = [{ interviewerId: userId }, { createdById: userId }]
  }

  const interviewSelect = {
    id: true,
    candidateId: true,
    scheduledAt: true,
    durationMinutes: true,
    status: true,
    meetingLink: true,
    candidate: { select: { name: true } },
    interviewer: { select: { id: true, firstName: true, lastName: true } },
  } satisfies Prisma.InterviewSelect

  const interviews = await prisma.interview.findMany({
    where,
    select: interviewSelect,
    orderBy: { scheduledAt: 'asc' },
  })

  type InterviewRow = Prisma.InterviewGetPayload<{ select: typeof interviewSelect }>

  return interviews.map((iv: InterviewRow) => ({
    id: `interview-${iv.id}`,
    source: 'interview' as const,
    title: iv.candidate.name,
    startTime: iv.scheduledAt.toISOString(),
    endTime: new Date(iv.scheduledAt.getTime() + iv.durationMinutes * 60000).toISOString(),
    isAllDay: false,
    sourceId: iv.candidateId,
    projectName: null,
    accountName: null,
    assignedTo: iv.interviewer,
    isCompleted: iv.status === 'COMPLETED',
    meetingLink: iv.meetingLink,
    description: `${iv.interviewer.firstName} ${iv.interviewer.lastName}`.trim() || null,
  }))
}

type CalendarDeliverableItem = CalendarItem & { projectId: string }

export async function fetchDeliverables(
  userId: string,
  role: UserRole,
  start: Date,
  end: Date,
  showCompleted: boolean,
  sourceFilter: Set<string>,
  assignedTo: 'me' | 'all',
  projectId?: string,
): Promise<CalendarItem[]> {
  const items: CalendarDeliverableItem[] = []
  const where: Prisma.DeliverableWhereInput = { deletedAt: null }

  if (role === 'BUILDER') {
    where.project = { members: { some: { userId } } }
  }

  if (projectId) {
    where.projectId = projectId
  } else if (assignedTo === 'me') {
    where.assignedToId = userId
  }

  if (!showCompleted) {
    where.status = { notIn: ['COMPLETED', 'CANCELLED'] }
  }

  const orConditions: Prisma.DeliverableWhereInput[] = []
  if (sourceFilter.has('deliverable_real_deadline')) {
    orConditions.push({ realDeadline: { gte: start, lte: end } })
  }
  if (sourceFilter.has('deliverable_internal_deadline')) {
    orConditions.push({ internalDeadline: { gte: start, lte: end } })
  }

  if (orConditions.length === 0) return items
  where.OR = orConditions

  const deliverables = await prisma.deliverable.findMany({
    where,
    select: {
      id: true,
      projectId: true,
      name: true,
      realDeadline: true,
      internalDeadline: true,
      status: true,
      assignedTo: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      project: { select: { id: true, name: true, account: { select: { name: true } } } },
    },
  })

  for (const d of deliverables) {
    const isCompleted = d.status === 'COMPLETED' || d.status === 'CANCELLED'

    if (
      sourceFilter.has('deliverable_real_deadline') &&
      d.realDeadline &&
      d.realDeadline >= start &&
      d.realDeadline <= end
    ) {
      items.push({
        id: `del-real-${d.id}`,
        source: 'deliverable_real_deadline',
        title: `${d.name} (account deadline)`,
        startTime: d.realDeadline.toISOString(),
        endTime: null,
        isAllDay: true,
        sourceId: d.id,
        projectId: d.projectId,
        projectName: d.project?.name ?? null,
        accountName: d.project?.account?.name ?? null,
        assignedTo: d.assignedTo,
        isCompleted,
        meetingLink: null,
        description: null,
      })
    }

    if (
      sourceFilter.has('deliverable_internal_deadline') &&
      d.internalDeadline &&
      d.internalDeadline >= start &&
      d.internalDeadline <= end
    ) {
      items.push({
        id: `del-int-${d.id}`,
        source: 'deliverable_internal_deadline',
        title: `${d.name} (internal deadline)`,
        startTime: d.internalDeadline.toISOString(),
        endTime: null,
        isAllDay: true,
        sourceId: d.id,
        projectId: d.projectId,
        projectName: d.project?.name ?? null,
        accountName: d.project?.account?.name ?? null,
        assignedTo: d.assignedTo,
        isCompleted,
        meetingLink: null,
        description: null,
      })
    }
  }

  return items
}

export async function fetchTasks(
  userId: string,
  role: UserRole,
  start: Date,
  end: Date,
  assignedTo: 'me' | 'all',
  showCompleted: boolean,
  projectId?: string,
): Promise<CalendarItem[]> {
  const where: Prisma.TaskWhereInput = {
    deletedAt: null,
    dueDate: { gte: start, lte: end },
  }

  if (projectId) {
    where.projectId = projectId
  } else if (assignedTo === 'me' || role === 'BUILDER') {
    where.assignedToId = userId
  } else if (assignedTo === 'all') {
    if (isBdEquivalent(role)) {
      where.OR = [{ assignedToId: userId }, { project: { members: { some: { userId } } } }]
    }
  }

  if (!showCompleted) {
    where.status = { notIn: ['DONE'] }
  }

  const taskSelect = {
    id: true,
    title: true,
    dueDate: true,
    status: true,
    assignedTo: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
    project: { select: { name: true, account: { select: { name: true } } } },
  } satisfies Prisma.TaskSelect

  const tasks = await prisma.task.findMany({
    where,
    select: taskSelect,
  })

  type TaskRow = Prisma.TaskGetPayload<{ select: typeof taskSelect }>

  return tasks
    .filter((t: TaskRow): t is TaskRow & { dueDate: Date } => t.dueDate != null)
    .map((t: TaskRow & { dueDate: Date }) => ({
      id: `task-${t.id}`,
      source: 'task' as const,
      title: t.title,
      startTime: t.dueDate.toISOString(),
      endTime: null,
      isAllDay: true,
      sourceId: t.id,
      projectName: t.project?.name ?? null,
      accountName: t.project?.account?.name ?? null,
      assignedTo: t.assignedTo,
      isCompleted: t.status === 'DONE',
      meetingLink: null,
      description: null,
    }))
}
