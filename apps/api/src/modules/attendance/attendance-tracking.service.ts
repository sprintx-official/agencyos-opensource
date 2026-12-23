import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { USER_SUMMARY_SELECT } from '../../shared/lib/prisma-selects'

const trackingSelect = {
  ...USER_SUMMARY_SELECT,
  attendanceTracked: true,
} satisfies Prisma.UserSelect

export async function listAttendanceTracking() {
  return prisma.user.findMany({
    where: { deletedAt: null, role: { not: 'CLIENT' } },
    select: trackingSelect,
    orderBy: [{ status: 'asc' }, { firstName: 'asc' }, { lastName: 'asc' }],
  })
}

export async function updateAttendanceTracking(actorId: string, userId: string, tracked: boolean) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const before = await tx.user.findFirst({
      where: { id: userId, deletedAt: null, role: { not: 'CLIENT' } },
      select: trackingSelect,
    })
    if (!before) return null
    if (before.attendanceTracked === tracked) return before
    const user = await tx.user.update({
      where: { id: userId },
      data: { attendanceTracked: tracked },
      select: trackingSelect,
    })
    await tx.activityLog.create({
      data: {
        userId: actorId,
        action: 'UPDATED',
        entityType: 'USER',
        entityId: userId,
        description: tracked
          ? 'Enabled team attendance tracking'
          : 'Disabled team attendance tracking',
        metadata: { kind: 'attendance_tracking', before: before.attendanceTracked, after: tracked },
      },
    })
    return user
  })
}
