import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { postCelebration } from '../project-chat/celebrations.service'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { dispatch } from '../notifications/notification-dispatcher'

export async function notifyDeliverableCompleted(
  deliverable: { id: string; name: string; projectId: string },
  actorId?: string,
) {
  if (!actorId) return
  try {
    const members = await prisma.projectMember.findMany({
      where: { projectId: deliverable.projectId },
      select: { userId: true },
    })
    const recipientIds = members
      .map((m: { userId: string }) => m.userId)
      .filter((id: string) => id !== actorId)
    if (recipientIds.length === 0) return
    await dispatch(getIO(), {
      recipientIds,
      type: 'DELIVERABLE_COMPLETED',
      persist: true,
      payload: {
        title: 'Deliverable completed',
        body: deliverable.name.substring(0, 200),
        tag: `deliverable:${deliverable.id}`,
        projectId: deliverable.projectId,
        deliverableId: deliverable.id,
      },
    })
  } catch (err) {
    logger.error({ err, deliverableId: deliverable.id }, 'DELIVERABLE_COMPLETED dispatch failed')
  }
}

export async function logDelivery(
  deliverableId: string,
  userId: string,
  notes?: string,
  deliveredAt?: string,
) {
  const deliverable = await prisma.deliverable.findUniqueOrThrow({
    where: { id: deliverableId },
    select: {
      revisionCount: true,
      projectId: true,
      name: true,
      deliveryLogs: { select: { id: true }, take: 1 },
    },
  })

  const hasExistingDelivery = deliverable.deliveryLogs.length > 0

  const [log] = await prisma.$transaction([
    prisma.deliveryLog.create({
      data: {
        deliverableId,
        deliveredById: userId,
        notes: notes || null,
        ...(deliveredAt ? { deliveredAt: new Date(deliveredAt) } : {}),
      },
      include: {
        deliveredBy: { select: USER_PUBLIC_SELECT },
      },
    }),
    prisma.deliverable.update({
      where: { id: deliverableId },
      data: {
        actualDeliveredOn: deliveredAt ? new Date(deliveredAt) : new Date(),
        ...(hasExistingDelivery ? { revisionCount: { increment: 1 } } : {}),
      },
    }),
  ])

  if (!hasExistingDelivery) {
    await postCelebration({
      projectId: deliverable.projectId,
      kind: 'deliverable_delivered',
      actorId: userId,
      subjectId: deliverableId,
      subjectName: deliverable.name,
    })
  }

  return log
}

export async function listDeliveryLogs(deliverableId: string) {
  return prisma.deliveryLog.findMany({
    where: { deliverableId },
    include: {
      deliveredBy: { select: USER_PUBLIC_SELECT },
    },
    orderBy: { deliveredAt: 'desc' },
  })
}

export async function createTimeEntry(
  deliverableId: string,
  userId: string,
  body: { hours: number | string; date: string; description?: string | null },
) {
  return prisma.timeEntry.create({
    data: {
      deliverableId,
      userId,
      hours: Number(body.hours),
      date: new Date(body.date),
      description: body.description || null,
    },
    include: {
      user: { select: USER_PUBLIC_SELECT },
    },
  })
}

export async function updateTimeEntry(
  entryId: string,
  body: { hours?: number | string; date?: string; description?: string | null },
) {
  const data: Prisma.TimeEntryUncheckedUpdateInput = {}
  if (body.hours !== undefined) data.hours = Number(body.hours)
  if (body.date !== undefined) data.date = new Date(body.date)
  if (body.description !== undefined) data.description = body.description || null

  return prisma.timeEntry.update({
    where: { id: entryId },
    data,
    include: {
      user: { select: USER_PUBLIC_SELECT },
    },
  })
}

export async function deleteTimeEntry(entryId: string) {
  return prisma.timeEntry.delete({ where: { id: entryId } })
}

export async function findTimeEntry(entryId: string, deliverableId: string) {
  return prisma.timeEntry.findFirst({ where: { id: entryId, deliverableId } })
}

export async function listTimeEntries(deliverableId: string, weekStart?: string) {
  const where: Prisma.TimeEntryWhereInput = { deliverableId }

  if (weekStart) {
    const start = new Date(weekStart)
    const end = new Date(start)
    end.setDate(end.getDate() + 7)
    where.date = { gte: start, lt: end }
  }

  return prisma.timeEntry.findMany({
    where,
    include: {
      user: { select: USER_PUBLIC_SELECT },
    },
    orderBy: { date: 'desc' },
  })
}

export async function getProjectAggregates(projectId: string) {
  const deliverables = await prisma.deliverable.findMany({
    where: { projectId },
    select: {
      id: true,
      status: true,
      salesChannelId: true,
      realDeadline: true,
      internalDeadline: true,
    },
  })

  const now = new Date()
  const weekStart = new Date(now)
  const day = weekStart.getDay()
  weekStart.setDate(weekStart.getDate() - (day === 0 ? 6 : day - 1))
  weekStart.setHours(0, 0, 0, 0)
  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekEnd.getDate() + 7)

  const deliverableIds = deliverables.map((d: (typeof deliverables)[number]) => d.id)
  const timeEntries = await prisma.timeEntry.findMany({
    where: {
      deliverableId: { in: deliverableIds },
      date: { gte: weekStart, lt: weekEnd },
    },
    select: { hours: true },
  })

  const hoursThisWeek = timeEntries.reduce(
    (sum: number, e: { hours: unknown }) => sum + Number(e.hours),
    0,
  )

  const activeCounts = deliverables.filter(
    (d: (typeof deliverables)[number]) => d.status === 'IN_PROGRESS' || d.status === 'IN_REVIEW',
  ).length

  const fortyEightHoursFromNow = new Date(now.getTime() + 48 * 60 * 60 * 1000)
  const dueSoonCount = deliverables.filter((d: (typeof deliverables)[number]) => {
    if (!d.realDeadline) return false
    return d.realDeadline <= fortyEightHoursFromNow && d.status !== 'COMPLETED'
  }).length

  const platformBreakdown: Record<string, number> = {}
  for (const d of deliverables) {
    const key = d.salesChannelId || 'direct'
    platformBreakdown[key] = (platformBreakdown[key] || 0) + 1
  }

  return {
    deliverableCount: deliverables.length,
    activeCounts,
    dueSoonCount,
    hoursThisWeek,
    platformBreakdown,
  }
}
