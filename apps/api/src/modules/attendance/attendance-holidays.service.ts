import type { AttendanceHoliday } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'

type HolidayRow = { id: string; name: string; date: Date; days: number; userIds: string[] }

export async function attendanceHolidays(
  start: Date,
  end: Date,
  userId?: string,
): Promise<AttendanceHoliday[]> {
  const rows = (await prisma.holiday.findMany({
    where: {
      date: { gte: start, lt: end },
      ...(userId ? { OR: [{ userIds: { isEmpty: true } }, { userIds: { has: userId } }] } : {}),
    },
    orderBy: { date: 'asc' },
  })) as HolidayRow[]
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    date: row.date.toISOString().slice(0, 10),
    days: row.days === 0.5 ? 0.5 : 1,
    userIds: row.userIds,
  }))
}

export function holidaysForUser(holidays: AttendanceHoliday[], userId: string) {
  return holidays.filter(
    (holiday) => holiday.userIds.length === 0 || holiday.userIds.includes(userId),
  )
}
