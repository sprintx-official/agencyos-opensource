import { prisma } from '../../shared/lib/prisma'
import { isBdEquivalent } from '@agencyos/types'
import { notFound } from '../../shared/lib/http-error'
import type {
  WeeklyHoursRow,
  WeeklyHoursResponse,
  HoursSheetShareInfo,
  ShareableUser,
} from '@agencyos/types'

export function parseWeekRange(weekStartStr: string): { weekStart: Date; weekEnd: Date } {
  const weekStart = new Date(`${weekStartStr}T00:00:00.000Z`)
  const weekEnd = new Date(weekStart)
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 7)
  return { weekStart, weekEnd }
}

export function toDateStr(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export async function getWeeklyHours(
  userId: string,
  weekStartStr: string,
  filterProjectId?: string,
  filterAccountId?: string,
): Promise<WeeklyHoursResponse> {
  const { weekStart, weekEnd } = parseWeekRange(weekStartStr)

  // Resolve account filter to project IDs before querying entries
  let accountProjectIds: string[] | undefined
  if (filterAccountId) {
    const projects = await prisma.project.findMany({
      where: { accountId: filterAccountId, deletedAt: null },
      select: { id: true },
    })
    accountProjectIds = projects.map((p: { id: string }) => p.id)
  }

  const whereProject: Record<string, unknown> = {}
  if (filterProjectId) {
    whereProject.OR = [
      { projectId: filterProjectId },
      { deliverable: { projectId: filterProjectId } },
    ]
  } else if (accountProjectIds) {
    whereProject.OR = [
      { projectId: { in: accountProjectIds } },
      { deliverable: { projectId: { in: accountProjectIds } } },
    ]
  }

  const entries = await prisma.timeEntry.findMany({
    where: {
      userId,
      date: { gte: weekStart, lt: weekEnd },
      ...whereProject,
    },
    include: {
      task: { select: { id: true, title: true } },
      deliverable: {
        select: {
          id: true,
          name: true,
          projectId: true,
          project: { select: { id: true, name: true } },
        },
      },
      project: { select: { id: true, name: true } },
    },
    orderBy: { date: 'asc' },
  })
  const benchRequests =
    filterProjectId || filterAccountId
      ? []
      : await prisma.benchRequest.findMany({
          where: {
            userId,
            status: 'APPROVED',
            date: { gte: weekStart, lt: weekEnd },
          },
          select: { date: true, hours: true },
          orderBy: { date: 'asc' },
        })

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, firstName: true, lastName: true, avatarUrl: true },
  })

  // Group entries into rows keyed by "deliverableId||projectId::taskId||_"
  const rowMap = new Map<string, WeeklyHoursRow>()
  const dailyTotals: Record<string, number> = {}
  const benchDays: Record<string, number> = {}

  for (const entry of entries) {
    const deliverableId = entry.deliverableId ?? null
    const taskId = entry.taskId ?? null

    // Resolve project from deliverable or direct project relation
    const projectId =
      entry.deliverable?.project.id ?? entry.project?.id ?? entry.projectId ?? 'unknown'
    const projectName = entry.deliverable?.project.name ?? entry.project?.name ?? ''

    const deliverablePart = deliverableId ?? projectId
    const taskPart = taskId ?? '_'
    const rowKey = `${deliverablePart}::${taskPart}`

    const dateStr = toDateStr(entry.date)
    const hours = Number(entry.hours)

    if (!rowMap.has(rowKey)) {
      rowMap.set(rowKey, {
        deliverableId,
        deliverableName: entry.deliverable?.name ?? '',
        projectId,
        projectName,
        taskId,
        taskTitle: entry.task?.title ?? null,
        days: {},
        total: 0,
      })
    }

    const row = rowMap.get(rowKey)!
    row.days[dateStr] = (row.days[dateStr] ?? 0) + hours
    row.total += hours

    dailyTotals[dateStr] = (dailyTotals[dateStr] ?? 0) + hours
  }

  for (const bench of benchRequests) {
    const dateStr = toDateStr(bench.date)
    benchDays[dateStr] = (benchDays[dateStr] ?? 0) + Number(bench.hours)
  }

  const weekTotal = Object.values(dailyTotals).reduce((sum, h) => sum + h, 0)
  const benchTotal = Object.values(benchDays).reduce((sum, h) => sum + h, 0)

  return {
    rows: Array.from(rowMap.values()),
    dailyTotals,
    benchDays,
    weekTotal,
    benchTotal,
    user,
  }
}

export async function canViewUserHours(
  callerId: string,
  callerRole: string,
  targetUserId: string,
): Promise<{ allowed: boolean; projectScope?: string[] }> {
  if (callerId === targetUserId) return { allowed: true }
  if (callerRole === 'OWNER') return { allowed: true }

  if (isBdEquivalent(callerRole)) {
    // BD users can view hours scoped to shared projects
    const [callerProjects, targetProjects] = await Promise.all([
      prisma.projectMember.findMany({
        where: { userId: callerId },
        select: { projectId: true },
      }),
      prisma.projectMember.findMany({
        where: { userId: targetUserId },
        select: { projectId: true },
      }),
    ])

    const callerSet = new Set(callerProjects.map((p: { projectId: string }) => p.projectId))
    const shared = targetProjects
      .map((p: { projectId: string }) => p.projectId)
      .filter((id: string) => callerSet.has(id))

    // An explicit share grants full access without project scoping — check even when shared projects exist
    const share = await prisma.hoursSheetShare.findUnique({
      where: { grantedToId_subjectUserId: { grantedToId: callerId, subjectUserId: targetUserId } },
    })
    if (share) return { allowed: true }

    if (shared.length > 0) return { allowed: true, projectScope: shared }
    return { allowed: false }
  }

  // Fall back to explicit HoursSheetShare grant
  const share = await prisma.hoursSheetShare.findUnique({
    where: { grantedToId_subjectUserId: { grantedToId: callerId, subjectUserId: targetUserId } },
  })

  return { allowed: share !== null }
}

export async function getViewableUsers(userId: string, role: string): Promise<ShareableUser[]> {
  if (role === 'OWNER') {
    return prisma.user.findMany({
      where: { deletedAt: null },
      select: { id: true, firstName: true, lastName: true, avatarUrl: true, role: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
    })
  }

  const shares = await prisma.hoursSheetShare.findMany({
    where: { grantedToId: userId },
    include: {
      subjectUser: {
        select: { id: true, firstName: true, lastName: true, avatarUrl: true, role: true },
      },
    },
  })

  return shares.map(
    (s: { subjectUser: { id: string; firstName: string; lastName: string; role: string } }) => ({
      id: s.subjectUser.id,
      firstName: s.subjectUser.firstName,
      lastName: s.subjectUser.lastName,
      role: s.subjectUser.role,
    }),
  )
}

export async function listShares(): Promise<HoursSheetShareInfo[]> {
  const shares = await prisma.hoursSheetShare.findMany({
    include: {
      grantedTo: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      subjectUser: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  return shares.map(
    (s: {
      id: string
      grantedTo: { id: string; firstName: string; lastName: string }
      subjectUser: { id: string; firstName: string; lastName: string }
      createdAt: Date
    }) => ({
      id: s.id,
      grantedTo: s.grantedTo,
      subjectUser: s.subjectUser,
      createdAt: s.createdAt.toISOString(),
    }),
  )
}

export async function createShares(
  grantedById: string,
  grantedToId: string,
  subjectUserIds: string[],
): Promise<void> {
  await prisma.$transaction(
    subjectUserIds.map((subjectUserId) =>
      prisma.hoursSheetShare.upsert({
        where: { grantedToId_subjectUserId: { grantedToId, subjectUserId } },
        create: { grantedById, grantedToId, subjectUserId },
        update: {},
        include: {
          grantedTo: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
          subjectUser: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        },
      }),
    ),
  )
}

export async function deleteShare(shareId: string): Promise<void> {
  try {
    await prisma.hoursSheetShare.delete({ where: { id: shareId } })
  } catch (err) {
    if ((err as { code?: string }).code === 'P2025') throw notFound('Share not found')
    throw err
  }
}

type ExportEntry = {
  date: Date
  hours: number | string
  description: string | null
  project: { name: string } | null
  deliverable: { name: string } | null
  task: { title: string } | null
}

function csvField(value: string): string {
  if (/[,"\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

const CSV_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function generateCsv(entries: ExportEntry[]): string {
  const header = 'Date,Day,Project,Deliverable,Task,Hours,Description'
  const rows = entries.map((e) => {
    const dateStr = toDateStr(e.date)
    const day = CSV_DAYS[e.date.getUTCDay()]
    const project = csvField(e.project?.name ?? '')
    const deliverable = csvField(e.deliverable?.name ?? '')
    const task = csvField(e.task?.title ?? '')
    const hours = Number(e.hours).toFixed(2)
    const description = csvField(e.description ?? '')
    return `${dateStr},${day},${project},${deliverable},${task},${hours},${description}`
  })
  return [header, ...rows].join('\n')
}

export async function getExportEntries(
  userId: string,
  weekStartStr: string,
  weekEndStr: string,
  projectScope?: string[],
) {
  const startDate = new Date(`${weekStartStr}T00:00:00.000Z`)
  const endDate = new Date(`${weekEndStr}T00:00:00.000Z`)

  const where: Record<string, unknown> = {
    userId,
    date: { gte: startDate, lt: endDate },
  }

  if (projectScope && projectScope.length > 0) {
    where.OR = [
      { projectId: { in: projectScope } },
      { deliverable: { projectId: { in: projectScope } } },
    ]
  }

  return prisma.timeEntry.findMany({
    where,
    include: {
      project: { select: { id: true, name: true } },
      deliverable: { select: { id: true, name: true } },
      task: { select: { id: true, title: true } },
    },
    orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
  })
}
