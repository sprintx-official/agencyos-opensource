import { prisma } from '../../shared/lib/prisma'

const READ_NOTIFICATION_RETENTION_MS = 30 * 24 * 60 * 60 * 1000

export function readNotificationCutoff(now = new Date()): Date {
  return new Date(now.getTime() - READ_NOTIFICATION_RETENTION_MS)
}

export async function cleanupReadNotifications(now = new Date()): Promise<{ deleted: number }> {
  const result = await prisma.notification.deleteMany({
    where: { isRead: true, createdAt: { lt: readNotificationCutoff(now) } },
  })
  return { deleted: result.count }
}
