import { isBdEquivalent } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { bdWhereClause } from '../accounts/accounts.service'
import type { ListActivityQuery } from './activity.schema'

type Actor = { userId: string; role: string }

type ActivityWhere = {
  OR?: Record<string, unknown>[]
  userId?: string
  entityType?: unknown
  entityId?: string
  createdAt?: { gte?: Date; lte?: Date }
}

const ids = (rows: { id: string }[]) => rows.map((row) => row.id)

async function buildScopeFilter(actor: Actor): Promise<Record<string, unknown>[] | null> {
  if (actor.role === 'BUILDER') {
    const [projectMembers, assignedOpportunities] = await Promise.all([
      prisma.projectMember.findMany({
        where: { userId: actor.userId },
        select: { projectId: true },
      }),
      prisma.opportunity.findMany({
        where: { assignedToId: actor.userId, deletedAt: null },
        select: { id: true },
      }),
    ])
    return [
      { userId: actor.userId },
      {
        entityType: 'PROJECT',
        entityId: { in: projectMembers.map((pm: { projectId: string }) => pm.projectId) },
      },
      { entityType: 'OPPORTUNITY', entityId: { in: ids(assignedOpportunities) } },
    ]
  }

  if (isBdEquivalent(actor.role)) {
    const accountIds = ids(
      await prisma.account.findMany({
        where: bdWhereClause(actor.userId, actor.role),
        select: { id: true },
      }),
    )
    const [projects, opportunities] = await Promise.all([
      prisma.project.findMany({ where: { accountId: { in: accountIds } }, select: { id: true } }),
      prisma.opportunity.findMany({
        where: { accountId: { in: accountIds }, deletedAt: null },
        select: { id: true },
      }),
    ])
    return [
      { userId: actor.userId },
      { entityType: 'PROJECT', entityId: { in: ids(projects) } },
      { entityType: 'OPPORTUNITY', entityId: { in: ids(opportunities) } },
      { entityType: 'CLIENT', entityId: { in: accountIds } },
    ]
  }

  return null
}

async function buildActivityWhere(
  actor: Actor,
  query: Pick<ListActivityQuery, 'userId' | 'entityType' | 'entityId' | 'startDate' | 'endDate'>,
) {
  const where: ActivityWhere = {}
  const scope = await buildScopeFilter(actor)
  if (scope) where.OR = scope

  if (query.userId) where.userId = actor.role === 'BUILDER' ? actor.userId : query.userId
  if (query.entityType) where.entityType = query.entityType
  if (query.entityId) where.entityId = query.entityId
  if (query.startDate || query.endDate) {
    where.createdAt = {
      ...(query.startDate && { gte: new Date(query.startDate) }),
      ...(query.endDate && { lte: new Date(`${query.endDate}T23:59:59.999Z`) }),
    }
  }
  return where
}

export async function listActivity(actor: Actor, query: ListActivityQuery) {
  const { page, limit } = query
  const where = await buildActivityWhere(actor, query)

  const [entries, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      include: { user: { select: USER_PUBLIC_SELECT } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.activityLog.count({ where }),
  ])

  return {
    data: await withSignedAvatars(entries),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}
