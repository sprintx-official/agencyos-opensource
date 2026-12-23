import type { BlockerStatus, Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT, USER_SUMMARY_SELECT } from '../../shared/lib/prisma-selects'
import { projectRoleWhereClause } from '../projects/projects.service'
import { blockerAccessFilter } from './blockers.access'
import { getTeamMemberIds } from '../teams/teams.service'

export const blockerInclude = {
  assignedTo: { select: USER_SUMMARY_SELECT },
  assignedBy: { select: USER_PUBLIC_SELECT },
  project: { select: { id: true, name: true } },
  account: { select: { id: true, name: true } },
  deliverable: { select: { id: true, name: true } },
} satisfies Prisma.BlockerInclude

export interface ListBlockersCtx {
  userId: string
  role: string
  clientProjectIds?: readonly string[]
}

export interface ListBlockersFilters {
  status?: BlockerStatus
  assignedToId?: string
  assignedToTeamId?: string
  projectId?: string
  accountId?: string
  search?: string
  sortBy?: 'dueDate' | 'updatedAt'
  sortOrder?: 'asc' | 'desc'
  page?: number
  limit?: number
}

function baseBlockerWhere(ctx: ListBlockersCtx): Prisma.BlockerWhereInput {
  return {
    deletedAt: null,
    ...(ctx.role === 'CLIENT'
      ? { projectId: { in: [...(ctx.clientProjectIds ?? [])] } }
      : blockerAccessFilter(ctx.userId, ctx.role)),
  }
}

export async function getBlockerStats(ctx: ListBlockersCtx, opts: { projectId?: string } = {}) {
  const where: Prisma.BlockerWhereInput = {
    AND: [
      baseBlockerWhere(ctx),
      {
        status: 'RESOLVED',
        resolvedAt: { not: null },
        ...(opts.projectId ? { projectId: opts.projectId } : {}),
      },
    ],
  }

  const rows = await prisma.blocker.findMany({
    where,
    select: { createdAt: true, resolvedAt: true },
  })

  const resolvedCount = rows.length
  if (resolvedCount === 0) return { avgResolutionMs: null, resolvedCount: 0 }

  const totalMs = rows.reduce(
    (sum: number, r: { createdAt: Date; resolvedAt: Date | null }) =>
      sum + ((r.resolvedAt as Date).getTime() - r.createdAt.getTime()),
    0,
  )
  return { avgResolutionMs: Math.round(totalMs / resolvedCount), resolvedCount }
}

export async function listBlockers(ctx: ListBlockersCtx, filters: ListBlockersFilters) {
  const { status, projectId, accountId, search } = filters

  const and: Prisma.BlockerWhereInput[] = [baseBlockerWhere(ctx)]

  if (status) and.push({ status })
  if (filters.assignedToId) and.push({ assignedToId: filters.assignedToId })
  else if (filters.assignedToTeamId)
    and.push({ assignedToId: { in: await getTeamMemberIds(filters.assignedToTeamId) } })
  if (projectId) and.push({ projectId })
  if (accountId) and.push({ accountId })
  if (search) {
    and.push({
      OR: [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { blockerFrom: { contains: search, mode: 'insensitive' } },
        { assignedTo: { firstName: { contains: search, mode: 'insensitive' } } },
        { assignedTo: { lastName: { contains: search, mode: 'insensitive' } } },
      ],
    })
  }

  const where: Prisma.BlockerWhereInput = { AND: and }

  const page = filters.page ?? 1
  const limit = Math.min(filters.limit ?? 500, 500)
  const skip = (page - 1) * limit
  const orderBy: Prisma.BlockerOrderByWithRelationInput[] =
    filters.sortBy === 'updatedAt'
      ? [
          { updatedAt: filters.sortOrder === 'asc' ? 'asc' : 'desc' },
          { createdAt: 'desc' },
          { id: 'asc' },
        ]
      : [{ dueDate: 'asc' }, { createdAt: 'desc' }]

  const [blockers, total] = await Promise.all([
    prisma.blocker.findMany({
      where,
      include: blockerInclude,
      orderBy,
      skip,
      take: limit,
    }),
    prisma.blocker.count({ where }),
  ])

  return { blockers, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
}

export async function getBlockerById(ctx: ListBlockersCtx, id: string) {
  const accessFilter =
    ctx.role === 'CLIENT'
      ? { projectId: { in: [...(ctx.clientProjectIds ?? [])] } }
      : blockerAccessFilter(ctx.userId, ctx.role)
  return prisma.blocker.findFirst({
    where: { id, deletedAt: null, ...accessFilter },
    include: blockerInclude,
  })
}

export interface BlockerDeliverableOption {
  id: string
  name: string
  projectId: string
  projectName: string
  accountId: string
}

export async function listBlockerDeliverableOptions(
  ctx: ListBlockersCtx,
): Promise<BlockerDeliverableOption[]> {
  const projectScope: Prisma.ProjectWhereInput =
    ctx.role === 'CLIENT'
      ? { id: { in: [...(ctx.clientProjectIds ?? [])] } }
      : projectRoleWhereClause(ctx.userId, ctx.role)
  const projects = await prisma.project.findMany({
    where: { deletedAt: null, ...projectScope },
    select: {
      id: true,
      name: true,
      accountId: true,
      deliverables: {
        where: { deletedAt: null },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      },
    },
    orderBy: { name: 'asc' },
  })

  const options: BlockerDeliverableOption[] = []
  for (const p of projects) {
    for (const d of p.deliverables) {
      options.push({
        id: d.id,
        name: d.name,
        projectId: p.id,
        projectName: p.name,
        accountId: p.accountId,
      })
    }
  }
  return options
}
