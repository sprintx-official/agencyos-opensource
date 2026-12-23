import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import {
  effectiveMemberIds,
  getDeliverables,
  getTasks,
  getTeamMemberIds,
  range,
  workingDays,
  workingHoursPerPerson,
  type Actor,
  type DashboardPeriod,
} from './team-lead-dashboard.service'
import { accessibleTaskWhere } from '../tasks/tasks.service'

interface CapacityDTO {
  estimatedHours: number
  availableHours: number
  headroom: number
  percent: number | null
  unestimatedCount: number
  unestimatedTasks: { id: string; title: string; project: { id: string; name: string } | null }[]
  workingDays: number
}

export async function getCapacity(
  teamId: string,
  period: DashboardPeriod,
  date: Date,
  actor: Actor,
  memberId?: string,
): Promise<CapacityDTO> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  const wd = workingDays(period, date)
  const availableHours = memberIds.length * workingHoursPerPerson(period, date)
  const { start, end } = range(period, date)

  const dueWhere: Prisma.TaskWhereInput = {
    assignedToId: { in: memberIds },
    deletedAt: null,
    dueDate: { gte: start, lt: end },
    AND: accessibleTaskWhere({ userId: actor.userId, role: actor.role }).AND,
  }

  const [agg, unestimatedTasks] = await Promise.all([
    memberIds.length === 0
      ? Promise.resolve({ _sum: { timeEstimate: null } })
      : prisma.task.aggregate({ _sum: { timeEstimate: true }, where: dueWhere }),
    memberIds.length === 0
      ? Promise.resolve([] as CapacityDTO['unestimatedTasks'])
      : prisma.task.findMany({
          where: { ...dueWhere, timeEstimate: null },
          select: { id: true, title: true, project: { select: { id: true, name: true } } },
          orderBy: { dueDate: 'asc' },
        }),
  ])

  const estimatedHours = Number(agg._sum.timeEstimate ?? 0)
  const headroom = availableHours - estimatedHours
  const percent = availableHours > 0 ? Math.round((estimatedHours / availableHours) * 100) : null

  return {
    estimatedHours,
    availableHours,
    headroom,
    percent,
    unestimatedCount: unestimatedTasks.length,
    unestimatedTasks,
    workingDays: wd,
  }
}

interface SummaryDTO {
  dueInPeriod: number
  overdueDeliverables: number
  openTasks: number
  highPriorityTasks: number
  hoursTotal: number
  capacityPercent: number | null
  workingDays: number
}

export async function getSummary(
  teamId: string,
  period: DashboardPeriod,
  date: Date,
  actor: Actor,
  memberId?: string,
): Promise<SummaryDTO> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  const { start, end } = range(period, date)
  const startOfToday = new Date()
  startOfToday.setUTCHours(0, 0, 0, 0)

  const [deliverables, tasks, capacity, hoursAgg] = await Promise.all([
    getDeliverables(teamId, period, date, memberId),
    getTasks(teamId, period, date, actor, memberId),
    getCapacity(teamId, period, date, actor, memberId),
    memberIds.length === 0
      ? Promise.resolve({ _sum: { hours: null } })
      : prisma.timeEntry.aggregate({
          _sum: { hours: true },
          where: { userId: { in: memberIds }, date: { gte: start, lt: end } },
        }),
  ])

  const dueInPeriod = deliverables.filter((d) => d.dueDate && new Date(d.dueDate) >= start).length
  const overdueDeliverables = deliverables.filter(
    (d) => d.dueDate && new Date(d.dueDate) < startOfToday,
  ).length
  const highPriorityTasks = tasks.filter((t) => t.priority === 'HIGH').length

  return {
    dueInPeriod,
    overdueDeliverables,
    openTasks: tasks.length,
    highPriorityTasks,
    hoursTotal: Number(hoursAgg._sum.hours ?? 0),
    capacityPercent: capacity.percent,
    workingDays: capacity.workingDays,
  }
}
