import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getIO } from '../../shared/socket'
import { dispatch } from '../notifications/notification-dispatcher'
import { COMPANY_TZ_OFFSET_MINUTES } from '../attendance/shift.service'

const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000

function formatCompanyLocalTime(at: Date): string {
  const local = new Date(at.getTime() + COMPANY_TZ_OFFSET_MINUTES * 60_000)
  const hours = String(local.getUTCHours()).padStart(2, '0')
  const minutes = String(local.getUTCMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

export async function processAttendanceCheckoutReminders(): Promise<{ sent: number }> {
  const cutoff = new Date(Date.now() - EIGHT_HOURS_MS)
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
          body: `It's been over 8 hours since you checked in at ${formatCompanyLocalTime(rec.checkedInAt)}. Tap to check out.`,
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
