import type { ChatAttendanceStatus } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { todayLocalDate } from './attendance.service'
import { getTeamDaily } from './attendance.team.service'

function dateString(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export async function getChatAttendanceStatus(
  userId: string,
  now: Date = new Date(),
): Promise<ChatAttendanceStatus | null> {
  const today = todayLocalDate(now)
  const [daily, currentLeave] = await Promise.all([
    getTeamDaily(dateString(today), [userId]),
    prisma.leaveRequest.findFirst({
      where: {
        userId,
        status: { in: ['PENDING', 'APPROVED'] },
        startDate: { lte: today },
        endDate: { gte: today },
      },
      select: { id: true },
    }),
  ])

  if (currentLeave) return 'ON_LEAVE'

  const row = daily.rows[0]
  if (!row) return null
  if (row.record?.breaks.some((entry) => entry.endedAt === null)) return 'ON_BREAK'
  if (row.presence === 'PRESENT') return 'PRESENT'
  if (row.presence === 'ON_LEAVE') return 'ON_LEAVE'
  if (row.presence === 'OVERDUE') return 'ABSENT'
  return null
}

export async function getTeamMemberChatStatus(
  userId: string,
): Promise<ChatAttendanceStatus | null | undefined> {
  const member = await prisma.user.findFirst({
    where: { id: userId, status: 'ACTIVE', role: { not: 'CLIENT' } },
    select: { id: true },
  })
  if (!member) return undefined
  return getChatAttendanceStatus(userId)
}
