import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import type { TeamHoursResponse, TeamHoursGroup, TeamHoursDay } from '@agencyos/types'
import { parseWeekRange, toDateStr } from './hours-sheet.service'

type ProjectSlot = {
  name: string
  hours: number
  taskId?: string
  userId?: string
  taskTitle?: string
  timerStartedAt?: string
  isRunningTimer?: boolean
}
type DayMap = Map<string, ProjectSlot>
type UserDateMap = Map<string, DayMap>

function elapsedTimerHours(startedAt: Date, now: Date) {
  const elapsed = Math.max(0, now.getTime() - startedAt.getTime())
  if (elapsed === 0) return 0.01
  return Math.min(999.99, Math.max(0.01, Math.round((elapsed / 3_600_000) * 100) / 100))
}

export async function getTeamHours(weekStartStr: string): Promise<TeamHoursResponse> {
  const { weekStart, weekEnd } = parseWeekRange(weekStartStr)

  const days: string[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart)
    d.setUTCDate(d.getUTCDate() + i)
    days.push(toDateStr(d))
  }

  const users = await prisma.user.findMany({
    where: { role: { in: ['BUILDER', 'BD', 'BD_MANAGER', 'BD_INTERN'] }, status: 'ACTIVE' },
    select: { id: true, firstName: true, lastName: true, avatarUrl: true, role: true },
    orderBy: [{ role: 'asc' }, { firstName: 'asc' }],
  })

  const userIds = users.map((u: { id: string }) => u.id)

  let entries: Array<{
    userId: string
    date: Date
    hours: number | string | { valueOf(): number }
    taskId: string | null
    task: { id: string; title: string } | null
    project: { id: string; name: string } | null
    deliverable: { project: { id: string; name: string } } | null
  }> = []

  if (userIds.length) {
    entries = await prisma.timeEntry.findMany({
      where: {
        userId: { in: userIds },
        date: { gte: weekStart, lt: weekEnd },
      },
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
  }

  const now = new Date()
  const activeTimers =
    userIds.length && now >= weekStart && now < weekEnd
      ? await prisma.activeTaskTimer.findMany({
          where: { userId: { in: userIds } },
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

  const agg = new Map<string, UserDateMap>()

  for (const e of entries) {
    const dateStr = toDateStr(e.date)
    const projectId = e.deliverable?.project.id ?? e.project?.id ?? 'unknown'
    const projectName = e.deliverable?.project.name ?? e.project?.name ?? '(unassigned)'
    const key = e.taskId ? `task:${e.taskId}` : projectId
    const name = e.task ? `${projectName} • ${e.task.title}` : projectName
    const hours = Number(e.hours)
    if (Number.isNaN(hours)) {
      logger.error(
        { userId: e.userId, date: e.date },
        'team-hours: NaN hours on time entry — skipping',
      )
      continue
    }

    if (!agg.has(e.userId)) agg.set(e.userId, new Map<string, DayMap>())
    const userMap = agg.get(e.userId)!
    if (!userMap.has(dateStr)) userMap.set(dateStr, new Map<string, ProjectSlot>())
    const dayMap = userMap.get(dateStr)!
    const existing = dayMap.get(key)
    if (existing) {
      existing.hours += hours
    } else {
      dayMap.set(key, {
        name,
        hours,
        taskId: e.taskId ?? undefined,
        userId: e.taskId ? e.userId : undefined,
        taskTitle: e.task?.title,
      })
    }
  }

  for (const timer of activeTimers) {
    const dateStr = toDateStr(now)
    if (!days.includes(dateStr)) continue
    const projectName = timer.task.deliverable?.project.name ?? timer.task.project?.name ?? 'Task'
    const hours = elapsedTimerHours(timer.startedAt, now)
    if (!agg.has(timer.userId)) agg.set(timer.userId, new Map<string, DayMap>())
    const userMap = agg.get(timer.userId)!
    if (!userMap.has(dateStr)) userMap.set(dateStr, new Map<string, ProjectSlot>())
    userMap.get(dateStr)!.set(`timer:${timer.id}`, {
      name: `${projectName} • ${timer.task.title}`,
      hours,
      taskId: timer.taskId,
      userId: timer.userId,
      taskTitle: timer.task.title,
      timerStartedAt: timer.startedAt.toISOString(),
      isRunningTimer: true,
    })
  }

  const groups: TeamHoursGroup[] = (['BUILDER', 'BD', 'BD_MANAGER', 'BD_INTERN'] as const).map(
    (role) => ({
      role,
      users: users
        .filter((u: { role: string }) => u.role === role)
        .map((u: { id: string; firstName: string; lastName: string; avatarUrl: string | null }) => {
          const userMap: UserDateMap = agg.get(u.id) ?? new Map<string, DayMap>()
          const daily: TeamHoursDay[] = days.map((date) => {
            const dayMap: DayMap = userMap.get(date) ?? new Map<string, ProjectSlot>()
            const breakdown = Array.from(dayMap.entries())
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
            const total = breakdown.reduce((sum, b) => sum + b.hours, 0)
            return { date, total, breakdown }
          })
          return {
            user: {
              id: u.id,
              firstName: u.firstName,
              lastName: u.lastName,
              avatarUrl: u.avatarUrl,
            },
            daily,
          }
        }),
    }),
  )

  return { weekStart: weekStartStr, days, groups }
}
