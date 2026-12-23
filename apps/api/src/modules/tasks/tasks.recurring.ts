import { prisma } from '../../shared/lib/prisma'
import type { Prisma, RecurringInterval, TaskPriority } from '@prisma/client'

interface RecurringTaskSource {
  id: string
  title: string
  description: string | null
  dueDate: Date | null
  startDate: Date | null
  priority: TaskPriority
  assignedToId: string
  assignedById: string
  projectId: string | null
  accountId: string | null
  deliverableId: string | null
  timeEstimate: number | null
  releaseNotes: string | null
  demoRecordingUrl: string | null
  recurringInterval: RecurringInterval | null
}

export async function maybeSpawnRecurring(existing: RecurringTaskSource) {
  if (existing.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: existing.projectId, deletedAt: null },
    })
    if (!project) return null
  }

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const nextTask = await tx.task.create({
      data: {
        title: existing.title,
        description: existing.description,
        dueDate: shiftRecurringDate(existing.dueDate, existing.recurringInterval),
        priority: existing.priority,
        status: 'TODO',
        assignedToId: existing.assignedToId,
        assignedById: existing.assignedById,
        projectId: existing.projectId,
        accountId: existing.accountId,
        deliverableId: existing.deliverableId,
        timeEstimate: existing.timeEstimate,
        releaseNotes: existing.releaseNotes,
        demoRecordingUrl: existing.demoRecordingUrl,
        startDate: shiftRecurringDate(existing.startDate, existing.recurringInterval),
        isRecurring: true,
        recurringInterval: existing.recurringInterval,
      },
    })
    await tx.activityLog.create({
      data: {
        userId: null,
        action: 'CREATED',
        entityType: 'TASK',
        entityId: nextTask.id,
        description: `Created task "${existing.title}" automatically from recurring task`,
        metadata: { sourceTaskId: existing.id, system: true },
      },
    })
    return nextTask.id
  })
}

function shiftRecurringDate(date: Date | null, interval: string | null) {
  if (!date) return null
  const next = new Date(date)
  // UTC arithmetic keeps the calendar day stable for non-UTC users.
  if (interval === 'DAILY') next.setUTCDate(next.getUTCDate() + 1)
  if (interval === 'WEEKLY') next.setUTCDate(next.getUTCDate() + 7)
  if (interval === 'MONTHLY') next.setUTCMonth(next.getUTCMonth() + 1)
  return next
}
