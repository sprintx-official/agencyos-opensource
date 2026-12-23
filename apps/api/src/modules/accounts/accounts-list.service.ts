import type { AccountStatus, Prisma } from '@prisma/client'
import { isBdEquivalent } from '@agencyos/types'
import type { AccountFilterCondition } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { teamLedAssigneeWhere } from '../../shared/lib/team-access'
import { projectRoleWhereClause } from '../projects/projects.service'
import { computeStalenessBucket } from './accounts.helpers'
import {
  computeFixedRevenue,
  countActiveProjects,
  ACCOUNT_PROJECTS_INCLUDE,
  ACCOUNT_ASSIGNMENTS_INCLUDE,
  mapAccountTags,
  mapAccountAssignments,
} from './accounts.formatters'
import { USER_SELECT } from '../../shared/lib/prisma-selects'
import { conditionsToWhere } from './accounts.filters'

export function bdWhereClause(userId: string, role: string) {
  if (role === 'OWNER' || role === 'BD_MANAGER') return {}
  return {
    OR: [{ createdById: userId }, { assignments: { some: { userId } } }],
  }
}

const SORT_MAP: Record<string, string> = {
  name: 'name',
  lastContactDate: 'lastContactDate',
  nextStepDueAt: 'nextStepDueAt',
  estimatedValue: 'estimatedValue',
  createdAt: 'createdAt',
  lastActivityAt: 'lastActivityAt',
}

const NON_TERMINAL_STATUSES = ['PROSPECT', 'INQUIRY', 'CONTACTED', 'ENGAGED', 'ACTIVE', 'INACTIVE']

interface AccountFilterParams {
  userId: string
  role: string
  // Kanban view forces non-terminal statuses, separate from user-set conditions.
  pipelineStatus?: string[]
  search?: string
  conditions?: AccountFilterCondition[]
}

function buildAccountsWhere(params: AccountFilterParams): Prisma.AccountWhereInput {
  const { userId, role, pipelineStatus, search, conditions: userConditions } = params
  const conditions: Prisma.AccountWhereInput[] = []

  const bdScope = bdWhereClause(userId, role)
  if (Object.keys(bdScope).length > 0) conditions.push(bdScope)

  // A user status condition would intersect with the pipeline scope and return zero rows
  const effectiveConditions =
    pipelineStatus && pipelineStatus.length > 0
      ? (userConditions ?? []).filter((c) => c.field !== 'status')
      : (userConditions ?? [])

  if (pipelineStatus && pipelineStatus.length > 0)
    conditions.push({ status: { in: pipelineStatus as AccountStatus[] } })

  if (effectiveConditions.length > 0) {
    const translated = conditionsToWhere(effectiveConditions, { currentUserId: userId })
    conditions.push(...translated)
  }

  if (search) {
    conditions.push({ OR: [{ name: { contains: search, mode: 'insensitive' } }] })
  }

  return conditions.length > 0 ? { AND: conditions } : {}
}

export interface AccountOption {
  id: string
  name: string
  status: string
}

export function accountOptionsWhereClause(userId: string, role: string): Prisma.AccountWhereInput {
  if (role === 'OWNER' || role === 'BD_MANAGER') return {}
  if (isBdEquivalent(role)) return bdWhereClause(userId, role)
  if (role === 'BUILDER') {
    return {
      OR: [
        {
          projects: {
            some: {
              deletedAt: null,
              ...projectRoleWhereClause(userId, role),
            },
          },
        },
        {
          tasks: {
            some: {
              deletedAt: null,
              projectId: null,
              OR: [
                { assignedToId: userId },
                { assignedById: userId },
                teamLedAssigneeWhere(userId),
              ],
            },
          },
        },
      ],
    }
  }
  return { id: { in: [] } }
}

export async function listAccountOptions(params: {
  userId: string
  role: string
}): Promise<AccountOption[]> {
  const where: Prisma.AccountWhereInput = {
    deletedAt: null,
    ...accountOptionsWhereClause(params.userId, params.role),
  }

  const rows = await prisma.account.findMany({
    where,
    select: { id: true, name: true, status: true },
    orderBy: { name: 'asc' },
  })

  return rows
}

export const ACCOUNT_LIST_INCLUDE = {
  tags: { include: { tag: true } },
  contacts: {
    where: { isPrimary: true, deletedAt: null },
    take: 1,
    include: { platformHandles: true },
  },
  projects: ACCOUNT_PROJECTS_INCLUDE,
  messages: {
    orderBy: { sentAt: 'desc' },
    take: 1,
    select: { sentAt: true },
  },
  assignments: ACCOUNT_ASSIGNMENTS_INCLUDE,
  createdBy: { select: USER_SELECT },
  primaryOwner: { select: USER_SELECT },
} satisfies Prisma.AccountInclude

type AccountListRow = Record<string, unknown> & {
  id: string
  tags: Parameters<typeof mapAccountTags>[0]
  contacts: { platformHandles?: { platform: string; handle: string }[] }[]
  projects: (Parameters<typeof computeFixedRevenue>[0][number] & { status: string })[]
  messages: { sentAt: Date | null }[]
  assignments: Parameters<typeof mapAccountAssignments>[0]
  lastContactDate: Date | null
}

export async function serializeAccountRows(rows: AccountListRow[]) {
  const accountIds = rows.map((r) => r.id)
  const lastTouches = await prisma.activityLog.findMany({
    where: {
      entityType: 'CLIENT',
      entityId: { in: accountIds },
      action: 'CONTACTED',
    },
    orderBy: [{ entityId: 'asc' }, { createdAt: 'desc' }],
    distinct: ['entityId'],
    select: { entityId: true, metadata: true },
  })
  const touchMap = new Map(
    lastTouches.map((t: (typeof lastTouches)[number]) => [
      t.entityId,
      (t.metadata as { touchKind?: string } | null)?.touchKind ?? null,
    ]),
  )

  const now = new Date()
  return rows.map((account) => {
    const { tags, contacts, projects, messages, assignments, ...rest } = account
    const totalRevenue = computeFixedRevenue(projects)
    return {
      ...rest,
      tags: mapAccountTags(tags),
      primaryContact: contacts[0] || null,
      primaryContactHandles: (contacts[0]?.platformHandles ?? []).map((h) => ({
        platform: h.platform,
        handle: h.handle,
      })),
      assignments: mapAccountAssignments(assignments),
      stalenessBucket: computeStalenessBucket(rest.lastContactDate, now),
      lastTouchKind: touchMap.get(rest.id) ?? null,
      stats: {
        activeProjects: countActiveProjects(projects),
        totalRevenue,
        lastMessageAt: messages[0]?.sentAt || null,
      },
    }
  })
}

export async function listAccounts(
  params: AccountFilterParams & {
    page: number
    limit: number
    sort?: string
    order?: 'asc' | 'desc'
  },
) {
  const { page, limit, sort = 'createdAt', order = 'desc' } = params
  const skip = (page - 1) * limit
  const where = buildAccountsWhere(params)

  const col = sort === 'status' ? 'status' : SORT_MAP[sort] || 'createdAt'
  const orderBy = { [col]: order }

  const [rows, total] = await Promise.all([
    prisma.account.findMany({
      where,
      include: ACCOUNT_LIST_INCLUDE,
      orderBy,
      skip,
      take: limit,
    }),
    prisma.account.count({ where }),
  ])

  const data = await serializeAccountRows(rows)
  return { data, total }
}

export async function getAccountsStats(params: AccountFilterParams) {
  const where = buildAccountsWhere(params)
  const endOfToday = new Date()
  endOfToday.setHours(23, 59, 59, 999)
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

  const [total, dueTodayCount, pipelineSum, staleCount] = await Promise.all([
    prisma.account.count({ where }),
    prisma.account.count({
      where: { AND: [where, { nextStepDueAt: { lte: endOfToday } }] },
    }),
    prisma.account.aggregate({
      _sum: { estimatedValue: true },
      where: { AND: [where, { status: { in: NON_TERMINAL_STATUSES } }] },
    }),
    prisma.account.count({
      where: {
        AND: [
          where,
          { status: { notIn: ['ACTIVE', 'CHURNED', 'LOST'] } },
          { OR: [{ lastContactDate: null }, { lastContactDate: { lte: sevenDaysAgo } }] },
        ],
      },
    }),
  ])

  return {
    total,
    dueToday: dueTodayCount,
    pipelineValue: Number(pipelineSum._sum.estimatedValue ?? 0),
    stale: staleCount,
  }
}
