import { EntityType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { dispatch } from '../notifications/notification-dispatcher'
import { currentPolicy } from '../../shared/lib/policy'

export async function processTaskDueReminders(): Promise<{ notified: number; checked: number }> {
  const now = new Date()
  const windowEnd = new Date(now.getTime() + currentPolicy().taskDueReminderHours * 60 * 60 * 1000)

  const tasks = await prisma.task.findMany({
    where: {
      deletedAt: null,
      status: { not: 'DONE' },
      dueDate: { gte: now, lte: windowEnd },
      assignedToId: { not: null },
    },
    select: {
      id: true,
      title: true,
      dueDate: true,
      assignedToId: true,
      projectId: true,
    },
  })

  if (tasks.length === 0) {
    return { notified: 0, checked: 0 }
  }

  const io = getIO()

  const outcomes = await Promise.all(
    tasks.map(async (task: (typeof tasks)[number]) => {
      if (!task.assignedToId) return false
      try {
        await dispatch(io, {
          recipientIds: [task.assignedToId],
          type: 'TASK_DUE',
          persist: true,
          dedup: { entityType: EntityType.TASK, entityId: task.id },
          payload: {
            title: 'Task due soon',
            body: task.title.substring(0, 200),
            tag: `task:${task.id}`,
            projectId: task.projectId,
            taskId: task.id,
          },
        })
        return true
      } catch (err) {
        logger.error({ err, taskId: task.id }, 'task-due dispatch failed')
        return false
      }
    }),
  )

  const notified = outcomes.filter(Boolean).length
  logger.info({ notified, checked: tasks.length }, 'Task due reminders processed')
  return { notified, checked: tasks.length }
}
