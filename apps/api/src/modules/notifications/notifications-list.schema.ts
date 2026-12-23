import { NotificationType } from '@prisma/client'
import { z } from 'zod'
import { decodeNotificationCursor } from './notification-cursor'

const visibleNotificationTypeSchema = z
  .enum(NotificationType)
  .refine((type) => type !== NotificationType.MESSAGE)

export const notificationListQuerySchema = z.object({
  section: z.enum(['unread', 'earlier']),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z
    .string()
    .min(1)
    .refine((cursor) => decodeNotificationCursor(cursor) !== null)
    .optional(),
  type: visibleNotificationTypeSchema.optional(),
})

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>
