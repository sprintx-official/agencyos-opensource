import { prisma } from '../../shared/lib/prisma'
import { todayLocalDate } from '../attendance/attendance.service'

export async function processAttendanceDayRollover(): Promise<{ updated: number }> {
  const result = await prisma.attendanceRecord.updateMany({
    where: { status: 'OPEN', leaveRequestId: null, date: { lt: todayLocalDate() } },
    data: { status: 'MISSED_CHECKOUT' },
  })
  return { updated: result.count }
}
