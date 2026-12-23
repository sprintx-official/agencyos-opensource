import type { Prisma } from '@prisma/client'
import type { YearlyAttendanceDTO } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { USER_SUMMARY_SELECT } from '../../shared/lib/prisma-selects'
import { attendanceRecordInclude, todayLocalDate, toDTO } from './attendance.service'
import { attendanceHolidays } from './attendance-holidays.service'
import { buildYearlyAttendance } from './attendance-yearly'

const userSelect = {
  ...USER_SUMMARY_SELECT,
  shift: { select: { ...USER_SUMMARY_SELECT.shift.select, workingDays: true } },
  employeeHrProfile: { select: { joiningDate: true } },
} satisfies Prisma.UserSelect

const leaveSelect = {
  type: true,
  kind: true,
  half: true,
  isUnpaid: true,
  reason: true,
  startDate: true,
  endDate: true,
  shortStart: true,
  shortEnd: true,
} satisfies Prisma.LeaveRequestSelect

const recordInclude = {
  ...attendanceRecordInclude,
  leaveRequest: { select: { kind: true } },
} satisfies Prisma.AttendanceRecordInclude

type YearlyUser = Prisma.UserGetPayload<{ select: typeof userSelect }>
type YearlyLeave = Prisma.LeaveRequestGetPayload<{ select: typeof leaveSelect }>
type YearlyRecord = Prisma.AttendanceRecordGetPayload<{ include: typeof recordInclude }>

export async function getYearlyAttendance(
  userId: string,
  year: number,
): Promise<YearlyAttendanceDTO | null> {
  const user = (await prisma.user.findFirst({
    where: { id: userId, role: { not: 'CLIENT' } },
    select: userSelect,
  })) as YearlyUser | null
  if (!user) return null
  const start = new Date(Date.UTC(year, 0, 1))
  const end = new Date(Date.UTC(year + 1, 0, 1))
  const [records, leaves] = (await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { userId, date: { gte: start, lt: end } },
      include: recordInclude,
      orderBy: { date: 'asc' },
    }),
    prisma.leaveRequest.findMany({
      where: { userId, status: 'APPROVED', startDate: { lt: end }, endDate: { gte: start } },
      select: leaveSelect,
    }),
  ])) as [YearlyRecord[], YearlyLeave[]]
  const holidays = await attendanceHolidays(start, end, userId)
  const joiningDate = user.employeeHrProfile?.joiningDate?.toISOString().slice(0, 10) ?? null
  return {
    year,
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: user.avatarUrl,
      role: user.role,
      status: user.status,
      shift: user.shift
        ? {
            id: user.shift.id,
            name: user.shift.name,
            startTime: user.shift.startTime,
            endTime: user.shift.endTime,
          }
        : null,
    },
    joiningDate,
    hasShift: user.shift !== null,
    ...buildYearlyAttendance({
      year,
      today: todayLocalDate().toISOString().slice(0, 10),
      joiningDate,
      shift: user.shift,
      records: records.map(toDTO),
      holidays,
      leaves: leaves.map((leave) => ({
        ...leave,
        startDate: leave.startDate.toISOString().slice(0, 10),
        endDate: leave.endDate.toISOString().slice(0, 10),
      })),
    }),
  }
}
