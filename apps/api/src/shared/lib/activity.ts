import type { ActivityAction, EntityType } from '@prisma/client'
import { prisma } from './prisma'
import { logger } from './logger'

export function logActivity(params: {
  userId: string
  action: ActivityAction
  entityType: EntityType
  entityId: string
  description: string
  metadata?: Record<string, unknown>
}) {
  prisma.activityLog
    .create({
      data: {
        userId: params.userId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        description: params.description,
        metadata: params.metadata || {},
      },
    })
    .catch((err: unknown) => logger.error(err, 'Failed to log activity'))
}
