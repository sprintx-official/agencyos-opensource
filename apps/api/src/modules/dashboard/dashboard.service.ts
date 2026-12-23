import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'

interface DashboardCtx {
  userId: string
  role: string
}

interface OverviewStats {
  tasks: {
    total: number
    byStatus: Record<string, number>
    overdue: number
  }
  upcomingMeetings: Array<{
    id: string
    startTime: Date
    account: { id: string; name: string } | null
    project: { id: string; name: string } | null
  }>
  recentActivity: Array<{
    id: string
    action: string
    description: string
    createdAt: Date
    user: {
      id: string
      firstName: string | null
      lastName: string | null
      avatarUrl: string | null
    }
  }>
  upcomingDeadlines: Array<{
    id: string
    name: string
    endDate: Date
    status: string
    project: { id: string; name: string }
  }>
  unfinishedDeliverables: Array<{
    id: string
    name: string
    status: 'PENDING' | 'IN_PROGRESS' | 'IN_REVIEW' | 'ON_HOLD'
    internalDeadline: Date | null
    project: { id: string; name: string }
    assignedTo: {
      id: string
      firstName: string | null
      lastName: string | null
      avatarUrl: string | null
    } | null
  }>
  fiverrLeads: Array<{
    id: string
    title: string
    budget: Prisma.Decimal | null
    status: string
  }>
  recentBlockers: Array<{
    id: string
    title: string
    status: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED'
    createdAt: Date
    project: { id: string; name: string } | null
    assignedTo: {
      id: string
      firstName: string | null
      lastName: string | null
      avatarUrl: string | null
    } | null
  }>
}

export async function getOverviewStats(ctx: DashboardCtx): Promise<OverviewStats> {
  const { userId, role } = ctx

  // For BUILDER role, fetch assigned project IDs once and reuse everywhere
  let builderProjectIds: string[] = []
  if (role === 'BUILDER') {
    const memberOf = await prisma.projectMember.findMany({
      where: { userId },
      select: { projectId: true },
    })
    builderProjectIds = memberOf.map((m: { projectId: string }) => m.projectId)
  }

  const taskWhere: Prisma.TaskWhereInput = { deletedAt: null }
  if (role === 'BUILDER') {
    taskWhere.assignedToId = userId
  }

  const tasksByStatus = await prisma.task.groupBy({
    by: ['status'],
    where: taskWhere,
    _count: true,
  })

  const overdueTasks = await prisma.task.count({
    where: {
      ...taskWhere,
      status: { notIn: ['DONE'] },
      dueDate: { lt: new Date() },
    },
  })

  const tasks = {
    total: tasksByStatus.reduce((sum: number, t: { _count: number }) => sum + t._count, 0),
    byStatus: Object.fromEntries(
      tasksByStatus.map((t: { status: string; _count: number }) => [t.status, t._count]),
    ),
    overdue: overdueTasks,
  }

  const now = new Date()
  const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  const meetingWhere: Prisma.MeetingWhereInput = {
    deletedAt: null,
    startTime: {
      gte: now,
      lte: sevenDaysFromNow,
    },
  }
  if (role === 'BUILDER') {
    meetingWhere.attendees = { some: { userId } }
  }

  const upcomingMeetings = await prisma.meeting.findMany({
    where: meetingWhere,
    select: {
      id: true,
      startTime: true,
      account: { select: { id: true, name: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { startTime: 'asc' },
    take: 5,
  })

  const activityWhere: Prisma.ActivityLogWhereInput = {}
  if (role === 'BUILDER') {
    activityWhere.OR = [{ userId }, { entityType: 'PROJECT', entityId: { in: builderProjectIds } }]
  }

  const recentActivity = await prisma.activityLog.findMany({
    where: activityWhere,
    select: {
      id: true,
      action: true,
      description: true,
      createdAt: true,
      user: { select: USER_PUBLIC_SELECT },
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  })

  const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  const deliverableWhere: Prisma.DeliverableWhereInput = {
    status: { notIn: ['COMPLETED'] },
    deletedAt: null,
    endDate: {
      gte: now,
      lte: thirtyDaysFromNow,
    },
  }
  if (role === 'BUILDER') {
    deliverableWhere.projectId = { in: builderProjectIds }
  }

  const upcomingDeadlines = await prisma.deliverable.findMany({
    where: deliverableWhere,
    select: {
      id: true,
      name: true,
      endDate: true,
      status: true,
      project: { select: { id: true, name: true } },
    },
    orderBy: { endDate: 'asc' },
    take: 6,
  })

  const unfinishedDeliverables =
    role === 'OWNER'
      ? await prisma.deliverable.findMany({
          where: {
            deletedAt: null,
            project: { deletedAt: null },
            status: { notIn: ['COMPLETED', 'CANCELLED'] },
          },
          select: {
            id: true,
            name: true,
            status: true,
            internalDeadline: true,
            project: { select: { id: true, name: true } },
            assignedTo: { select: USER_PUBLIC_SELECT },
          },
          orderBy: [{ internalDeadline: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
        })
      : []

  const fiverrLeads =
    role === 'BD' || role === 'BD_MANAGER'
      ? await prisma.opportunity.findMany({
          where: {
            deletedAt: null,
            platform: 'FIVERR',
            assignedToId: userId,
            status: { in: ['NEW', 'PURSUING', 'IN_PROGRESS'] },
          },
          select: {
            id: true,
            title: true,
            budget: true,
            status: true,
          },
          orderBy: [{ budget: { sort: 'desc', nulls: 'last' } }, { title: 'asc' }],
        })
      : []

  const blockerWhere: Prisma.BlockerWhereInput = {
    deletedAt: null,
    status: { in: ['PENDING', 'IN_PROGRESS'] },
  }
  if (role !== 'OWNER') {
    blockerWhere.OR = [{ assignedById: userId }, { assignedToId: userId }]
  }

  const recentBlockers = await prisma.blocker.findMany({
    where: blockerWhere,
    select: {
      id: true,
      title: true,
      status: true,
      createdAt: true,
      project: { select: { id: true, name: true } },
      assignedTo: { select: USER_PUBLIC_SELECT },
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  })

  return {
    tasks,
    upcomingMeetings,
    recentActivity,
    upcomingDeadlines,
    unfinishedDeliverables,
    fiverrLeads,
    recentBlockers,
  }
}
