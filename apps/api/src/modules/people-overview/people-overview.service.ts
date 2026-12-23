import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { USER_SUMMARY_SELECT } from '../../shared/lib/prisma-selects'
import { aggregate } from '../attendance/attendance.aggregate'
import { attendanceRecordInclude, toDTO as attendanceToDTO } from '../attendance/attendance.service'
import type {
  PeopleDayDetailDTO,
  PeopleOverviewDTO,
  PeopleOverviewRow,
  UserSummary,
  WorkDayStatusDTO,
} from '@agencyos/types'

const dayEntrySelect = {
  id: true,
  hours: true,
  description: true,
  project: { select: { name: true } },
  deliverable: { select: { name: true, project: { select: { name: true } } } },
  task: { select: { id: true, title: true } },
} satisfies Prisma.TimeEntrySelect
type DayEntry = Prisma.TimeEntryGetPayload<{ select: typeof dayEntrySelect }>

const benchInclude = {
  benchRequests: { orderBy: { createdAt: 'desc' as const } },
} satisfies Prisma.WorkDayStatusInclude
type WorkStatusWithBench = Prisma.WorkDayStatusGetPayload<{ include: typeof benchInclude }>
type BenchRow = WorkStatusWithBench['benchRequests'][number]

const MS_PER_HOUR = 3_600_000

function dateFromStr(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function dateStr(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setUTCDate(out.getUTCDate() + n)
  return out
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

function enumerateDays(from: string, to: string): string[] {
  const start = dateFromStr(from)
  const end = dateFromStr(to)
  const days: string[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(dateStr(d))
  return days
}

export async function getPeopleOverview(
  from: string,
  to: string,
  restrictToUserIds?: string[],
): Promise<PeopleOverviewDTO> {
  const rangeStart = dateFromStr(from)
  const rangeEndExclusive = addDays(dateFromStr(to), 1)
  const days = enumerateDays(from, to)

  if (restrictToUserIds && restrictToUserIds.length === 0) return { from, to, days, rows: [] }

  const users = (await prisma.user.findMany({
    where: {
      status: 'ACTIVE',
      deletedAt: null,
      role: { notIn: ['OWNER', 'CLIENT'] },
      ...(restrictToUserIds ? { id: { in: restrictToUserIds } } : {}),
    },
    select: USER_SUMMARY_SELECT,
    orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
  })) as UserSummary[]

  if (users.length === 0) return { from, to, days, rows: [] }

  const userIds = users.map((u) => u.id)
  const dateWhere = { gte: rangeStart, lt: rangeEndExclusive }

  const [timeEntries, attendance, workStatuses] = await Promise.all([
    prisma.timeEntry.findMany({
      where: { userId: { in: userIds }, date: dateWhere },
      select: { userId: true, date: true, hours: true },
    }),
    prisma.attendanceRecord.findMany({
      where: { userId: { in: userIds }, date: dateWhere },
      include: attendanceRecordInclude,
    }),
    prisma.workDayStatus.findMany({
      where: { userId: { in: userIds }, date: dateWhere },
      select: {
        userId: true,
        date: true,
        approvedBenchHours: true,
        approvedLeaveHours: true,
      },
    }),
  ])

  const trackedByKey = new Map<string, number>()
  for (const e of timeEntries) {
    const hours = Number(e.hours)
    if (Number.isNaN(hours)) {
      logger.error({ userId: e.userId, date: e.date }, 'people-overview: NaN hours — skipping')
      continue
    }
    const key = `${e.userId}|${dateStr(e.date)}`
    trackedByKey.set(key, (trackedByKey.get(key) ?? 0) + hours)
  }

  const attendanceByKey = new Map<string, { netMs: number; status: string; isLate: boolean }>()
  for (const r of attendance) {
    const { netMs } = aggregate({ segments: r.segments, breaks: r.breaks })
    attendanceByKey.set(`${r.userId}|${dateStr(r.date)}`, {
      netMs,
      status: r.status,
      isLate: r.isLate,
    })
  }

  const benchByKey = new Map<string, number>()
  const leaveByKey = new Map<string, number>()
  for (const w of workStatuses) {
    const key = `${w.userId}|${dateStr(w.date)}`
    benchByKey.set(key, Number(w.approvedBenchHours))
    leaveByKey.set(key, Number(w.approvedLeaveHours))
  }

  const rows: PeopleOverviewRow[] = users.map((user) => {
    let trackedHours = 0
    let workedHours = 0
    let benchHours = 0
    let leaveHours = 0
    let daysPresent = 0
    let lateDays = 0
    let missedCheckouts = 0

    const daily = days.map((date) => {
      const key = `${user.id}|${date}`
      const att = attendanceByKey.get(key)
      const worked = att ? round2(att.netMs / MS_PER_HOUR) : 0
      const tracked = round2(trackedByKey.get(key) ?? 0)
      const bench = benchByKey.get(key) ?? 0
      const leave = leaveByKey.get(key) ?? 0

      trackedHours += tracked
      workedHours += worked
      benchHours += bench
      leaveHours += leave
      if (att && att.netMs > 0) daysPresent++
      if (att?.isLate) lateDays++
      if (att && (att.status === 'MISSED_CHECKOUT' || att.status === 'NO_SHOW')) missedCheckouts++

      return {
        date,
        trackedHours: tracked,
        workedHours: worked,
        benchHours: bench,
        leaveHours: leave,
        attendanceStatus: (att?.status ??
          null) as PeopleOverviewRow['daily'][number]['attendanceStatus'],
        isLate: att?.isLate ?? false,
      }
    })

    return {
      user,
      trackedHours: round2(trackedHours),
      workedHours: round2(workedHours),
      benchHours: round2(benchHours),
      leaveHours: round2(leaveHours),
      daysPresent,
      lateDays,
      missedCheckouts,
      daily,
    }
  })

  return { from, to, days, rows }
}

export async function getPeopleDayDetail(
  userId: string,
  date: string,
  restrictToUserIds?: string[],
): Promise<PeopleDayDetailDTO | null> {
  const day = dateFromStr(date)

  if (restrictToUserIds && !restrictToUserIds.includes(userId)) return null

  const user = (await prisma.user.findFirst({
    where: { id: userId, status: 'ACTIVE', deletedAt: null, role: { notIn: ['OWNER', 'CLIENT'] } },
    select: USER_SUMMARY_SELECT,
  })) as UserSummary | null

  if (!user) return null

  const recordPromise = prisma.attendanceRecord.findUnique({
    where: { userId_date: { userId, date: day } },
    include: attendanceRecordInclude,
  })
  const entriesPromise = prisma.timeEntry.findMany({
    where: { userId, date: day },
    select: dayEntrySelect,
    orderBy: { hours: 'desc' },
  })
  const workStatusPromise = prisma.workDayStatus.findUnique({
    where: { userId_date: { userId, date: day } },
    include: benchInclude,
  })
  const record = await recordPromise
  const entries = (await entriesPromise) as DayEntry[]
  const workStatus = (await workStatusPromise) as WorkStatusWithBench | null

  const workDayStatus: WorkDayStatusDTO | null = workStatus
    ? {
        id: workStatus.id,
        userId: workStatus.userId,
        date: dateStr(workStatus.date),
        expectedHours: Number(workStatus.expectedHours),
        approvedWorkHours: Number(workStatus.approvedWorkHours),
        approvedBenchHours: Number(workStatus.approvedBenchHours),
        approvedLeaveHours: Number(workStatus.approvedLeaveHours),
        missingHours: Number(workStatus.missingHours),
        status: workStatus.status,
        reviewStatus: workStatus.reviewStatus,
        benchRequests: workStatus.benchRequests.map((r: BenchRow) => ({
          id: r.id,
          userId: r.userId,
          date: dateStr(r.date),
          hours: Number(r.hours),
          reason: r.reason,
          note: r.note,
          status: r.status,
          reviewedAt: r.reviewedAt?.toISOString() ?? null,
          reviewNote: r.reviewNote,
        })),
      }
    : null

  return {
    user,
    date,
    attendance: record ? attendanceToDTO(record) : null,
    timeEntries: entries.map((e: DayEntry) => ({
      id: e.id,
      taskId: e.task?.id ?? null,
      hours: Number(e.hours),
      description: e.description,
      projectName: e.deliverable?.project.name ?? e.project?.name ?? null,
      deliverableName: e.deliverable?.name ?? null,
      taskTitle: e.task?.title ?? null,
    })),
    workDayStatus,
  }
}

// Union of every team this user leads, including themselves. Empty means they
// lead nothing, which the router treats as no access rather than "see all".
export async function getLeadScopeUserIds(leadUserId: string): Promise<string[]> {
  const teams = await prisma.team.findMany({
    where: { teamLeadId: leadUserId, deletedAt: null },
    select: { teamLeadId: true, members: { select: { userId: true } } },
  })
  const ids = new Set<string>()
  for (const team of teams) {
    ids.add(team.teamLeadId)
    for (const member of team.members) ids.add(member.userId)
  }
  return Array.from(ids)
}
