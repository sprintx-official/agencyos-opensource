import { attendanceHolidays } from './attendance-holidays.service'
import { isoWeekdayOf } from '@agencyos/validation'
import { policyOn } from '../../shared/lib/policy'
import { prisma } from '../../shared/lib/prisma'
import { attendanceRecordInclude, toDTO } from './attendance.service'
import type {
  MyMonthlyAttendanceDTO,
  MyMonthlyLeaveBreakdown,
  MyMonthlyStats,
  MyWeeklyAttendanceDTO,
} from '@agencyos/types'

function isWorkingDate(date: string): boolean {
  return policyOn(date).workingDays.includes(isoWeekdayOf(date))
}

function countWorkingDays(start: Date, end: Date): number {
  let count = 0
  for (let ms = start.getTime(); ms < end.getTime(); ms += 86_400_000) {
    if (isWorkingDate(new Date(ms).toISOString().slice(0, 10))) count++
  }
  return count
}

function monthBounds(monthStr: string): { start: Date; end: Date; workingDays: number } {
  const [yr, mo] = monthStr.split('-').map(Number)
  const start = new Date(Date.UTC(yr, mo - 1, 1))
  const end = new Date(Date.UTC(yr, mo, 1))
  return { start, end, workingDays: countWorkingDays(start, end) }
}

function emptyLeaves(): MyMonthlyLeaveBreakdown {
  return { sick: 0, casual: 0, annual: 0, other: 0, total: 0 }
}

function aggregateStats(
  records: { status: string; isLate: boolean; leaveReason: string | null; date?: Date }[],
  workingDays: number,
  holidays = new Map<string, number>(),
): MyMonthlyStats {
  const stats: MyMonthlyStats = {
    onTime: 0,
    late: 0,
    noShow: 0,
    leaves: emptyLeaves(),
    workingDays,
  }

  for (const r of records) {
    const holidayDays = r.date ? (holidays.get(r.date.toISOString().slice(0, 10)) ?? 0) : 0
    if (r.leaveReason != null) {
      switch (r.leaveReason) {
        case 'SICK':
          stats.leaves.sick++
          break
        case 'CASUAL':
          stats.leaves.casual++
          break
        case 'ANNUAL':
          stats.leaves.annual++
          break
        default:
          stats.leaves.other++
      }
      stats.leaves.total++
    } else if (r.status === 'CLOSED' || r.status === 'MISSED_CHECKOUT') {
      if (r.isLate && holidayDays !== 1) stats.late++
      else stats.onTime++
    } else if (r.status === 'NO_SHOW') {
      stats.noShow += 1 - holidayDays
    }
  }

  return stats
}

export async function getMyMonth(
  userId: string,
  monthStr: string,
): Promise<MyMonthlyAttendanceDTO> {
  const { start, end, workingDays } = monthBounds(monthStr)
  const records = await prisma.attendanceRecord.findMany({
    where: { userId, date: { gte: start, lt: end } },
    include: attendanceRecordInclude,
    orderBy: { date: 'desc' },
  })

  const holidays = await attendanceHolidays(start, end, userId)
  return {
    month: monthStr,
    records: records.map(toDTO),
    stats: aggregateStats(
      records,
      workingDays -
        holidays.reduce(
          (sum, holiday) => sum + (isWorkingDate(holiday.date) ? holiday.days : 0),
          0,
        ),
      new Map(holidays.map((holiday) => [holiday.date, holiday.days])),
    ),
  }
}

function weekBounds(weekStartStr: string): { start: Date; end: Date; workingDays: number } {
  const [y, m, d] = weekStartStr.split('-').map(Number)
  const start = new Date(Date.UTC(y, m - 1, d))
  const end = new Date(Date.UTC(y, m - 1, d + 7))
  return { start, end, workingDays: countWorkingDays(start, end) }
}

export async function getMyWeek(
  userId: string,
  weekStartStr: string,
): Promise<MyWeeklyAttendanceDTO> {
  const { start, end, workingDays } = weekBounds(weekStartStr)
  const records = await prisma.attendanceRecord.findMany({
    where: { userId, date: { gte: start, lt: end } },
    include: attendanceRecordInclude,
    orderBy: { date: 'desc' },
  })

  const holidays = await attendanceHolidays(start, end, userId)
  return {
    weekStart: weekStartStr,
    records: records.map(toDTO),
    stats: aggregateStats(
      records,
      workingDays -
        holidays.reduce(
          (sum, holiday) => sum + (isWorkingDate(holiday.date) ? holiday.days : 0),
          0,
        ),
      new Map(holidays.map((holiday) => [holiday.date, holiday.days])),
    ),
  }
}
