import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { USER_SUMMARY_SELECT } from '../../shared/lib/prisma-selects'
import { aggregate } from './attendance.aggregate'
import { attendanceRecordInclude, toDTO, todayLocalDate } from './attendance.service'
import { attendanceHolidays, holidaysForUser } from './attendance-holidays.service'
import { buildMonthlyAttendance } from './attendance.monthly'
import { buildDailyAttendance } from './daily-summary'
import type {
  AttendanceLeaveReason,
  AttendanceLocation,
  AttendanceStatus,
  TeamDailyDTO,
  TeamMonthlyDTO,
  TeamWeeklyDTO,
  UserSummary,
  YearlyAttendanceLeave,
} from '@agencyos/types'

type RecordWithRelations = Prisma.AttendanceRecordGetPayload<{
  include: typeof attendanceRecordInclude
}>

const TEAM_ATTENDANCE_USER_SELECT = {
  ...USER_SUMMARY_SELECT,
  shift: {
    select: {
      ...USER_SUMMARY_SELECT.shift.select,
      workingDays: true,
    },
  },
  employeeHrProfile: { select: { department: true, employeeCode: true } },
} satisfies Prisma.UserSelect

type TeamAttendanceUser = Prisma.UserGetPayload<{ select: typeof TEAM_ATTENDANCE_USER_SELECT }>

function dateFromStr(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setUTCDate(out.getUTCDate() + n)
  return out
}

function dateStr(d: Date): string {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

interface LiveState {
  onBreak: boolean
  openLocation: AttendanceLocation | null
}

function liveState(r: RecordWithRelations): LiveState {
  return {
    onBreak: r.breaks.some((b) => b.endedAt === null),
    openLocation: r.segments.find((s) => s.endedAt === null)?.location ?? null,
  }
}

function rosterWhere(userIds?: string[]): Prisma.UserWhereInput {
  return {
    attendanceTracked: true,
    deletedAt: null,
    ...(userIds
      ? { id: { in: userIds }, status: 'ACTIVE', role: { not: 'CLIENT' } }
      : { status: 'ACTIVE', role: { notIn: ['OWNER', 'CLIENT'] } }),
  }
}

export async function getTeamDaily(dateStr: string, userIds?: string[]): Promise<TeamDailyDTO> {
  const date = dateFromStr(dateStr)
  const users = (await prisma.user.findMany({
    where: rosterWhere(userIds),
    select: TEAM_ATTENDANCE_USER_SELECT,
    orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
  })) as TeamAttendanceUser[]
  const rosterIds = users.map((u) => u.id)
  const records = (await prisma.attendanceRecord.findMany({
    where: { date, userId: { in: rosterIds } },
    include: attendanceRecordInclude,
  })) as RecordWithRelations[]
  const holidays = await attendanceHolidays(date, addDays(date, 1))
  const byUser = new Map<string, RecordWithRelations>(records.map((r) => [r.userId, r]))
  const sources = users.map((u) => {
    const record = byUser.get(u.id)
    const user: UserSummary = {
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      avatarUrl: u.avatarUrl,
      role: u.role,
      status: u.status,
      teamLeadId: u.teamLeadId,
      shift: u.shift
        ? {
            id: u.shift.id,
            name: u.shift.name,
            startTime: u.shift.startTime,
            endTime: u.shift.endTime,
          }
        : null,
    }
    return {
      user,
      department: u.employeeHrProfile?.department ?? null,
      holiday: holidaysForUser(holidays, u.id)[0] ?? null,
      shiftWorkingDays: u.shift?.workingDays ?? null,
      record: record ? toDTO(record) : null,
    }
  })
  return { date: dateStr, ...buildDailyAttendance(dateStr, sources) }
}

export async function getTeamWeekly(
  weekStartStr: string,
  userIds?: string[],
): Promise<TeamWeeklyDTO> {
  const weekStart = dateFromStr(weekStartStr)
  const weekEnd = addDays(weekStart, 7)
  const users = (await prisma.user.findMany({
    where: rosterWhere(userIds),
    select: USER_SUMMARY_SELECT,
    orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
  })) as UserSummary[]
  const records = (await prisma.attendanceRecord.findMany({
    where: {
      date: { gte: weekStart, lt: weekEnd },
      userId: { in: users.map((u) => u.id) },
    },
    include: attendanceRecordInclude,
  })) as RecordWithRelations[]
  const byUserDate = new Map<string, ReturnType<typeof aggregate>>()
  const statusByUserDate = new Map<string, AttendanceStatus>()
  const leaveByUserDate = new Map<string, AttendanceLeaveReason | null>()
  const liveByUserDate = new Map<string, LiveState>()
  for (const r of records) {
    const key = `${r.userId}|${dateStr(r.date)}`
    byUserDate.set(
      key,
      aggregate({
        segments: r.segments,
        breaks: r.breaks,
      }),
    )
    statusByUserDate.set(key, r.status)
    leaveByUserDate.set(key, r.leaveReason)
    liveByUserDate.set(key, liveState(r))
  }
  return {
    weekStart: weekStartStr,
    users: users.map((user) => {
      const days = []
      let netMs = 0
      let officeMs = 0
      let remoteMs = 0
      for (let i = 0; i < 7; i++) {
        const dt = dateStr(addDays(weekStart, i))
        const key = `${user.id}|${dt}`
        const t = byUserDate.get(key)
        const live = liveByUserDate.get(key)
        const cell = {
          date: dt,
          netMs: t?.netMs ?? 0,
          officeMs: t?.officeMs ?? 0,
          remoteMs: t?.remoteMs ?? 0,
          status: statusByUserDate.get(key) ?? null,
          leaveReason: leaveByUserDate.get(key) ?? null,
          onBreak: live?.onBreak ?? false,
          openLocation: live?.openLocation ?? null,
        }
        days.push(cell)
        netMs += cell.netMs
        officeMs += cell.officeMs
        remoteMs += cell.remoteMs
      }
      return { user, days, totals: { netMs, officeMs, remoteMs } }
    }),
  }
}

export async function getTeamMonthly(
  monthStr: string,
  userIds?: string[],
): Promise<TeamMonthlyDTO> {
  const [yr, mo] = monthStr.split('-').map(Number)
  const start = new Date(Date.UTC(yr, mo - 1, 1))
  const end = new Date(Date.UTC(yr, mo, 1))

  const users = (await prisma.user.findMany({
    where: rosterWhere(userIds),
    select: TEAM_ATTENDANCE_USER_SELECT,
    orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
  })) as TeamAttendanceUser[]
  const records = (await prisma.attendanceRecord.findMany({
    where: {
      date: { gte: start, lt: end },
      userId: { in: users.map((u) => u.id) },
    },
    include: attendanceRecordInclude,
  })) as RecordWithRelations[]

  const leaves = (await prisma.leaveRequest.findMany({
    where: {
      userId: { in: users.map((u) => u.id) },
      status: 'APPROVED',
      startDate: { lt: end },
      endDate: { gte: start },
    },
    select: {
      userId: true,
      type: true,
      kind: true,
      half: true,
      isUnpaid: true,
      reason: true,
      startDate: true,
      endDate: true,
      shortStart: true,
      shortEnd: true,
    },
  })) as (YearlyAttendanceLeave & { userId: string; startDate: Date; endDate: Date })[]
  const holidays = await attendanceHolidays(start, end)
  const recordsByUser = new Map<string, ReturnType<typeof toDTO>[]>()
  for (const r of records) {
    const userRecords = recordsByUser.get(r.userId) ?? []
    userRecords.push(toDTO(r))
    recordsByUser.set(r.userId, userRecords)
  }

  return {
    month: monthStr,
    users: users.map((user) => {
      const calculated = buildMonthlyAttendance({
        month: monthStr,
        today: dateStr(todayLocalDate()),
        shift: user.shift
          ? {
              startTime: user.shift.startTime,
              endTime: user.shift.endTime,
              workingDays: user.shift.workingDays,
            }
          : null,
        records: recordsByUser.get(user.id) ?? [],
        holidays: holidaysForUser(holidays, user.id),
        leaves: leaves
          .filter((leave) => leave.userId === user.id)
          .map((leave) => ({
            ...leave,
            startDate: dateStr(leave.startDate),
            endDate: dateStr(leave.endDate),
          })),
      })
      const publicUser: UserSummary = {
        ...user,
        shift: user.shift
          ? {
              id: user.shift.id,
              name: user.shift.name,
              startTime: user.shift.startTime,
              endTime: user.shift.endTime,
            }
          : null,
      }
      return {
        user: publicUser,
        employeeCode: user.employeeHrProfile?.employeeCode ?? null,
        daysPresent: calculated.summary.present,
        workdaysInMonth: calculated.summary.scheduledWorkdays,
        totals: calculated.totals,
        missedCheckouts: calculated.summary.missedCheckouts,
        summary: calculated.summary,
        heatmap: calculated.heatmap,
      }
    }),
  }
}
