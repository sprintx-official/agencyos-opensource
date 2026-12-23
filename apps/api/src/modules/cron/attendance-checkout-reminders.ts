import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { dispatch } from '../notifications/notification-dispatcher'
import { companyParts, currentPolicy } from '../../shared/lib/policy'

export async function processAttendanceCheckoutReminders(): Promise<{ sent: number }> {
  const hours = currentPolicy().checkoutReminderHours
  const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000)
  const candidates = await prisma.attendanceRecord.findMany({
    where: {
      status: 'OPEN',
      reminderSentAt: null,
      checkedInAt: { lt: cutoff },
    },
    select: { id: true, userId: true, checkedInAt: true },
  })

  let sent = 0
  for (const rec of candidates) {
    try {
      await dispatch(getIO(), {
        recipientIds: [rec.userId],
        type: 'ATTENDANCE_CHECKOUT_MISSED',
        persist: true,
        payload: {
          title: 'You forgot to check out',
          body: `It's been over ${hours === 1 ? '1 hour' : `${hours} hours`} since you checked in at ${companyParts(rec.checkedInAt!).time}. Tap to check out.`,
          tag: `attendance:${rec.id}`,
          projectId: null,
        },
      })
      await prisma.attendanceRecord.update({
        where: { id: rec.id },
        data: { reminderSentAt: new Date() },
      })
      sent++
    } catch (err) {
      logger.error({ err, recordId: rec.id }, 'attendance reminder dispatch failed')
    }
  }
  return { sent }
}
