import type { Prisma } from '@prisma/client'
import type {
  TeamDailyDTO,
  TeamHoursDay,
  TeamHoursUserRow,
  TeamMonthlyDTO,
  TeamWeeklyDTO,
} from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { getTeamDaily, getTeamMonthly, getTeamWeekly } from '../attendance/attendance.team.service'
import {
  effectiveMemberIds,
  getTeamMemberIds,
  range,
  type DashboardPeriod,
} from './team-lead-dashboard.service'

// Attendance + hours services bucket time by UTC calendar day, so the day-string list is built in
// UTC. The window itself comes from range() so it stays identical to the deliverables/tasks window.
function utcDayStr(d: Date): string {
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, '0')
  const day = String(d.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function utcPeriodWindow(
  period: DashboardPeriod,
  date: Date,
): { start: Date; end: Date; days: string[] } {
  const { start, end } = range(period, date)
  const days: string[] = []
  const cursor = new Date(start)
  while (cursor < end) {
    days.push(utcDayStr(cursor))
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return { start, end, days }
}

interface TeamHoursResult {
  days: string[]
  groups: Array<{ role: string; users: TeamHoursUserRow[] }>
}

type HoursEntryRow = {
  userId: string
  date: Date
  hours: Prisma.Decimal
  taskId: string | null
  task: { id: string; title: string } | null
  project: { id: string; name: string } | null
  deliverable: { project: { id: string; name: string } } | null
}

type HoursSlot = {
  name: string
  hours: number
  taskId?: string
  userId?: string
  taskTitle?: string
  timerStartedAt?: string
  isRunningTimer?: boolean
}

function elapsedTimerHours(startedAt: Date, now: Date): number {
  const elapsed = Math.max(0, now.getTime() - startedAt.getTime())
  if (elapsed === 0) return 0.01
  return Math.min(999.99, Math.max(0.01, Math.round((elapsed / 3_600_000) * 100) / 100))
}

export async function getHours(
  teamId: string,
  period: DashboardPeriod,
  date: Date,
  memberId?: string,
): Promise<TeamHoursResult> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  const { start, end, days } = utcPeriodWindow(period, date)
  if (memberIds.length === 0) return { days, groups: [] }

  const users = await prisma.user.findMany({
    where: { id: { in: memberIds } },
    select: { ...USER_PUBLIC_SELECT, role: true },
    orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
  })

  const entries: HoursEntryRow[] = await prisma.timeEntry.findMany({
    where: { userId: { in: memberIds }, date: { gte: start, lt: end } },
    select: {
      userId: true,
      date: true,
      hours: true,
      taskId: true,
      task: { select: { id: true, title: true } },
      project: { select: { id: true, name: true } },
      deliverable: { select: { project: { select: { id: true, name: true } } } },
    },
  })

  const now = new Date()
  const activeTimers =
    now >= start && now < end
      ? await prisma.activeTaskTimer.findMany({
          where: { userId: { in: memberIds } },
          select: {
            id: true,
            userId: true,
            taskId: true,
            startedAt: true,
            task: {
              select: {
                title: true,
                project: { select: { id: true, name: true } },
                deliverable: { select: { project: { select: { id: true, name: true } } } },
              },
            },
          },
        })
      : []

  // userId -> date -> projectId -> { name, hours }
  const agg = new Map<string, Map<string, Map<string, HoursSlot>>>()
  for (const e of entries) {
    const dateStr = utcDayStr(e.date)
    const projectId = e.deliverable?.project.id ?? e.project?.id ?? 'unknown'
    const projectName = e.deliverable?.project.name ?? e.project?.name ?? '(unassigned)'
    const key = e.taskId ? `task:${e.taskId}` : projectId
    const name = e.task ? `${projectName} • ${e.task.title}` : projectName
    const hours = Number(e.hours)
    if (Number.isNaN(hours)) continue
    if (!agg.has(e.userId)) agg.set(e.userId, new Map())
    const byDate = agg.get(e.userId)!
    if (!byDate.has(dateStr)) byDate.set(dateStr, new Map())
    const byProject = byDate.get(dateStr)!
    const existing = byProject.get(key)
    if (existing) existing.hours += hours
    else {
      byProject.set(key, {
        name,
        hours,
        taskId: e.taskId ?? undefined,
        userId: e.taskId ? e.userId : undefined,
        taskTitle: e.task?.title,
      })
    }
  }

  for (const timer of activeTimers) {
    const dateStr = utcDayStr(now)
    if (!days.includes(dateStr)) continue
    const projectName = timer.task.deliverable?.project.name ?? timer.task.project?.name ?? 'Task'
    if (!agg.has(timer.userId)) agg.set(timer.userId, new Map())
    const byDate = agg.get(timer.userId)!
    if (!byDate.has(dateStr)) byDate.set(dateStr, new Map())
    byDate.get(dateStr)!.set(`timer:${timer.id}`, {
      name: `${projectName} • ${timer.task.title}`,
      hours: elapsedTimerHours(timer.startedAt, now),
      taskId: timer.taskId,
      userId: timer.userId,
      taskTitle: timer.task.title,
      timerStartedAt: timer.startedAt.toISOString(),
      isRunningTimer: true,
    })
  }

  const rowFor = (u: (typeof users)[number]): TeamHoursUserRow => {
    const byDate = agg.get(u.id)
    const daily: TeamHoursDay[] = days.map((d) => {
      const byProject = byDate?.get(d)
      const breakdown = byProject
        ? Array.from(byProject.entries())
            .map(([projectId, v]) => ({
              projectId,
              projectName: v.name,
              hours: v.hours,
              taskId: v.taskId,
              userId: v.userId,
              taskTitle: v.taskTitle,
              timerStartedAt: v.timerStartedAt,
              isRunningTimer: v.isRunningTimer,
            }))
            .sort((a, b) => b.hours - a.hours)
        : []
      const total = breakdown.reduce((sum, b) => sum + b.hours, 0)
      return { date: d, total, breakdown }
    })
    return {
      user: { id: u.id, firstName: u.firstName, lastName: u.lastName, avatarUrl: u.avatarUrl },
      daily,
    }
  }

  const groupsMap = new Map<string, TeamHoursUserRow[]>()
  for (const u of users) {
    if (!groupsMap.has(u.role)) groupsMap.set(u.role, [])
    groupsMap.get(u.role)!.push(rowFor(u))
  }
  const groups = Array.from(groupsMap.entries()).map(([role, rows]) => ({ role, users: rows }))

  return { days, groups }
}

type AttendanceResult =
  | { period: 'day'; daily: TeamDailyDTO }
  | { period: 'week'; weekly: TeamWeeklyDTO }
  | { period: 'month'; monthly: TeamMonthlyDTO }

export async function getAttendance(
  teamId: string,
  period: DashboardPeriod,
  date: Date,
  memberId?: string,
): Promise<AttendanceResult> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  const { start } = utcPeriodWindow(period, date)
  if (period === 'week') {
    return { period: 'week', weekly: await getTeamWeekly(utcDayStr(start), memberIds) }
  }
  if (period === 'month') {
    return {
      period: 'month',
      monthly: await getTeamMonthly(utcDayStr(start).slice(0, 7), memberIds),
    }
  }
  return { period: 'day', daily: await getTeamDaily(utcDayStr(start), memberIds) }
}

interface MeetingDTO {
  id: string
  title: string
  startTime: string
  endTime: string | null
  meetingType: string
  platform: string
  account: { id: string; name: string } | null
  project: { id: string; name: string } | null
  attendeeNames: string[]
  hasTranscript: boolean
}

const MEETING_SELECT = {
  id: true,
  title: true,
  startTime: true,
  endTime: true,
  meetingType: true,
  platform: true,
  transcript: true,
  account: { select: { id: true, name: true } },
  project: { select: { id: true, name: true } },
  attendees: { select: { user: { select: { firstName: true, lastName: true } } } },
} satisfies Prisma.MeetingSelect

type MeetingRow = Prisma.MeetingGetPayload<{ select: typeof MEETING_SELECT }>

export async function getMeetings(
  teamId: string,
  period: DashboardPeriod,
  date: Date,
  memberId?: string,
): Promise<MeetingDTO[]> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  if (memberIds.length === 0) return []
  const { start, end } = range(period, date)

  const rows: MeetingRow[] = await prisma.meeting.findMany({
    where: {
      deletedAt: null,
      startTime: { gte: start, lt: end },
      attendees: { some: { userId: { in: memberIds } } },
    },
    select: MEETING_SELECT,
    orderBy: { startTime: 'asc' },
  })

  return rows.map((m) => ({
    id: m.id,
    title: m.title,
    startTime: m.startTime.toISOString(),
    endTime: m.endTime ? m.endTime.toISOString() : null,
    meetingType: m.meetingType,
    platform: m.platform,
    account: m.account,
    project: m.project,
    attendeeNames: m.attendees
      .filter((a) => a.user)
      .map((a) => `${a.user!.firstName} ${a.user!.lastName}`),
    hasTranscript: Boolean(m.transcript),
  }))
}
