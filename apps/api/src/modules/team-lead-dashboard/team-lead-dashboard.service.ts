import type { Prisma } from '@prisma/client'
import type { TeamInfo, UserPublic } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { isoWeekdayOf } from '@agencyos/validation'
import { policyOn } from '../../shared/lib/policy'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { getTeamMemberIds } from '../teams/teams.service'
import { accessibleTaskWhere } from '../tasks/tasks.service'

export interface Actor {
  userId: string
  role: string
}

export type DashboardPeriod = 'day' | 'week' | 'month'
export type ListStatus = 'all' | 'active' | 'completed'

export class TeamAccessError extends Error {
  constructor() {
    super('You do not lead this team')
    this.name = 'TeamAccessError'
  }
}

const memberUserSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  avatarUrl: true,
} as const

const teamInclude = {
  teamLead: { select: memberUserSelect },
  members: { include: { user: { select: memberUserSelect } } },
} as const

type TeamWithRelations = Prisma.TeamGetPayload<{ include: typeof teamInclude }>

function toTeamInfo(team: TeamWithRelations): TeamInfo {
  return {
    id: team.id,
    name: team.name,
    teamLead: team.teamLead,
    members: team.members.map((m) => m.user),
    createdAt: team.createdAt.toISOString(),
  }
}

export async function getMyLeadTeams(userId: string): Promise<TeamInfo[]> {
  const teams = await prisma.team.findMany({
    where: { teamLeadId: userId, deletedAt: null },
    include: teamInclude,
    orderBy: { createdAt: 'asc' },
  })
  return teams.map(toTeamInfo)
}

export async function assertLeadsTeam(userId: string, role: string, teamId: string): Promise<void> {
  if (role === 'OWNER') return
  const team = await prisma.team.findFirst({
    where: { id: teamId, teamLeadId: userId, deletedAt: null },
    select: { id: true },
  })
  if (!team) throw new TeamAccessError()
}

export { getTeamMemberIds }

async function teamProjectIds(memberIds: string[]): Promise<string[]> {
  if (memberIds.length === 0) return []
  const rows = await prisma.projectMember.findMany({
    where: { userId: { in: memberIds }, project: { deletedAt: null } },
    select: { projectId: true },
    distinct: ['projectId'],
  })
  return rows.map((r: { projectId: string }) => r.projectId)
}

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setUTCHours(0, 0, 0, 0)
  return d
}

function weekStart(date: Date): Date {
  const d = startOfDay(date)
  const day = d.getUTCDay()
  const diff = d.getUTCDate() - day + (day === 0 ? -6 : 1)
  d.setUTCDate(diff)
  return d
}

export function range(period: DashboardPeriod, date: Date): { start: Date; end: Date } {
  if (period === 'week') {
    const start = weekStart(date)
    const end = new Date(start)
    end.setUTCDate(end.getUTCDate() + 7)
    return { start, end }
  }
  if (period === 'month') {
    const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
    const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1))
    return { start, end }
  }
  const start = startOfDay(date)
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 1)
  return { start, end }
}

function workingDates(period: DashboardPeriod, date: Date): string[] {
  const { start, end } = range(period, date)
  const dates: string[] = []
  const cursor = new Date(start)
  while (cursor < end) {
    const day = cursor.toISOString().slice(0, 10)
    if (policyOn(day).workingDays.includes(isoWeekdayOf(day))) dates.push(day)
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
  return dates
}

export function workingDays(period: DashboardPeriod, date: Date): number {
  return workingDates(period, date).length
}

export function workingHoursPerPerson(period: DashboardPeriod, date: Date): number {
  return workingDates(period, date).reduce((sum, day) => sum + policyOn(day).standardHoursPerDay, 0)
}

export function effectiveMemberIds(memberIds: string[], memberId?: string): string[] {
  if (!memberId) return memberIds
  return memberIds.includes(memberId) ? [memberId] : []
}

interface DeliverableDTO {
  id: string
  title: string
  dueDate: string | null
  status: string
  project: { id: string; name: string }
  account: { id: string; name: string } | null
  assignee: UserPublic | null
}

interface TeamProjectDTO {
  id: string
  name: string
  status: string
  account: { id: string; name: string } | null
  deliverableProgress: { total: number; completed: number }
}

const DELIVERABLE_SELECT = {
  id: true,
  name: true,
  status: true,
  internalDeadline: true,
  realDeadline: true,
  endDate: true,
  project: {
    select: { id: true, name: true, account: { select: { id: true, name: true } } },
  },
  assignedTo: { select: USER_PUBLIC_SELECT },
} satisfies Prisma.DeliverableSelect

type DeliverableRow = Prisma.DeliverableGetPayload<{ select: typeof DELIVERABLE_SELECT }>

export async function getDeliverables(
  teamId: string,
  period: DashboardPeriod,
  date: Date,
  memberId?: string,
): Promise<DeliverableDTO[]> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  const projectIds = await teamProjectIds(memberIds)
  if (projectIds.length === 0) return []

  const { end } = range(period, date)
  const rows: DeliverableRow[] = await prisma.deliverable.findMany({
    where: {
      projectId: { in: projectIds },
      deletedAt: null,
      status: { notIn: ['COMPLETED', 'CANCELLED'] },
    },
    select: DELIVERABLE_SELECT,
  })

  return rows
    .map((r) => ({ r, deadline: r.internalDeadline ?? r.realDeadline ?? r.endDate }))
    .filter(
      (x): x is { r: DeliverableRow; deadline: Date } => x.deadline !== null && x.deadline < end,
    )
    .sort((a, b) => a.deadline.getTime() - b.deadline.getTime())
    .map(({ r, deadline }) => ({
      id: r.id,
      title: r.name,
      dueDate: deadline.toISOString(),
      status: r.status,
      project: { id: r.project.id, name: r.project.name },
      account: r.project.account
        ? { id: r.project.account.id, name: r.project.account.name }
        : null,
      assignee: r.assignedTo,
    }))
}

export async function getTeamDeliverableList(
  teamId: string,
  status: ListStatus,
  memberId?: string,
): Promise<DeliverableDTO[]> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  const projectIds = await teamProjectIds(memberIds)
  if (projectIds.length === 0) return []

  const where: Prisma.DeliverableWhereInput = { projectId: { in: projectIds }, deletedAt: null }
  if (status === 'completed') where.status = 'COMPLETED'
  else if (status === 'active') where.status = { notIn: ['COMPLETED', 'CANCELLED'] }

  const rows: DeliverableRow[] = await prisma.deliverable.findMany({
    where,
    select: DELIVERABLE_SELECT,
  })

  const dir = status === 'completed' ? -1 : 1
  return rows
    .map((r) => ({ r, deadline: r.internalDeadline ?? r.realDeadline ?? r.endDate }))
    .sort((a, b) => {
      if (a.deadline === null && b.deadline === null) return 0
      if (a.deadline === null) return 1
      if (b.deadline === null) return -1
      return dir * (a.deadline.getTime() - b.deadline.getTime())
    })
    .map(({ r, deadline }) => ({
      id: r.id,
      title: r.name,
      dueDate: deadline ? deadline.toISOString() : null,
      status: r.status,
      project: { id: r.project.id, name: r.project.name },
      account: r.project.account
        ? { id: r.project.account.id, name: r.project.account.name }
        : null,
      assignee: r.assignedTo,
    }))
}

const PROJECT_LIST_SELECT = {
  id: true,
  name: true,
  status: true,
  account: { select: { id: true, name: true } },
  deliverables: { where: { deletedAt: null }, select: { status: true } },
} satisfies Prisma.ProjectSelect

type ProjectListRow = Prisma.ProjectGetPayload<{ select: typeof PROJECT_LIST_SELECT }>

export async function getTeamProjectsList(
  teamId: string,
  status: ListStatus,
  memberId?: string,
): Promise<TeamProjectDTO[]> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  const projectIds = await teamProjectIds(memberIds)
  if (projectIds.length === 0) return []

  const where: Prisma.ProjectWhereInput = { id: { in: projectIds }, deletedAt: null }
  if (status === 'completed') where.status = 'COMPLETED'
  else if (status === 'active') where.status = { notIn: ['COMPLETED', 'CANCELLED'] }

  const rows: ProjectListRow[] = await prisma.project.findMany({
    where,
    select: PROJECT_LIST_SELECT,
    orderBy: { name: 'asc' },
  })

  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    account: p.account ?? null,
    deliverableProgress: {
      total: p.deliverables.length,
      completed: p.deliverables.filter((d) => d.status === 'COMPLETED').length,
    },
  }))
}

interface TaskDTO {
  id: string
  title: string
  status: string
  priority: string
  dueDate: string | null
  project: { id: string; name: string } | null
  assignee: UserPublic
}

const TASK_SELECT = {
  id: true,
  title: true,
  status: true,
  priority: true,
  dueDate: true,
  project: { select: { id: true, name: true } },
  assignedTo: { select: USER_PUBLIC_SELECT },
} satisfies Prisma.TaskSelect

type TaskRow = Prisma.TaskGetPayload<{ select: typeof TASK_SELECT }>

export async function getTasks(
  teamId: string,
  period: DashboardPeriod,
  date: Date,
  actor: Actor,
  memberId?: string,
  status: ListStatus = 'active',
): Promise<TaskDTO[]> {
  const memberIds = effectiveMemberIds(await getTeamMemberIds(teamId), memberId)
  if (memberIds.length === 0) return []

  const { start, end } = range(period, date)
  // Not-completed tasks window by due date (or are undated); completed tasks window by completedAt.
  const notDone: Prisma.TaskWhereInput = {
    status: { not: 'DONE' },
    OR: [{ dueDate: { gte: start, lt: end } }, { dueDate: null }],
  }
  const done: Prisma.TaskWhereInput = { status: 'DONE', completedAt: { gte: start, lt: end } }
  const windowWhere: Prisma.TaskWhereInput =
    status === 'completed' ? done : status === 'all' ? { OR: [notDone, done] } : notDone

  const rows: TaskRow[] = await prisma.task.findMany({
    where: {
      assignedToId: { in: memberIds },
      deletedAt: null,
      AND: [...accessibleTaskWhere({ userId: actor.userId, role: actor.role }).AND, windowWhere],
    },
    select: TASK_SELECT,
    orderBy: { dueDate: 'asc' },
  })

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    priority: r.priority,
    dueDate: r.dueDate ? r.dueDate.toISOString() : null,
    project: r.project,
    assignee: r.assignedTo,
  }))
}
