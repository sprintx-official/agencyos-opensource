import { EntityType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { dispatch } from '../notifications/notification-dispatcher'
import { currentPolicy } from '../../shared/lib/policy'

export async function processBlockerDueReminders(): Promise<{
  notified: number
  failed: number
  checked: number
}> {
  const now = new Date()
  const windowEnd = new Date(
    now.getTime() + currentPolicy().blockerDueReminderHours * 60 * 60 * 1000,
  )

  const blockers = await prisma.blocker.findMany({
    where: {
      deletedAt: null,
      status: { not: 'RESOLVED' },
      dueDate: { gte: now, lte: windowEnd },
    },
    select: {
      id: true,
      title: true,
      description: true,
      dueDate: true,
      assignedToId: true,
      projectId: true,
    },
  })

  if (blockers.length === 0) {
    return { notified: 0, failed: 0, checked: 0 }
  }

  const io = getIO()

  const outcomes = await Promise.all(
    blockers.map(async (blocker: (typeof blockers)[number]) => {
      try {
        await dispatch(io, {
          recipientIds: [blocker.assignedToId],
          type: 'BLOCKER_DUE',
          persist: true,
          dedup: { entityType: EntityType.BLOCKER, entityId: blocker.id },
          payload: {
            title: 'Blocker due soon',
            body: (blocker.description ?? blocker.title).substring(0, 200),
            tag: `blocker:${blocker.id}`,
            projectId: blocker.projectId,
            blockerId: blocker.id,
          },
        })
        return true
      } catch (err) {
        logger.error({ err, blockerId: blocker.id }, 'blocker-due dispatch failed')
        return false
      }
    }),
  )

  const notified = outcomes.filter(Boolean).length
  const failed = outcomes.length - notified
  if (failed > 0) {
    logger.warn(
      { notified, failed, checked: blockers.length },
      'blocker-due cron had partial failures',
    )
  } else {
    logger.info({ notified, checked: blockers.length }, 'Blocker due reminders processed')
  }
  return { notified, failed, checked: blockers.length }
}
