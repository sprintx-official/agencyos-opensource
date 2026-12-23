import type { ActivityAction, BlockerStatus, Prisma } from '@prisma/client'
import { isBdEquivalent } from '@agencyos/types'
import type { z } from 'zod'
import type { createBlockerSchema, updateBlockerSchema } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { emptyToNull } from '../../shared/lib/utils'
import { blockerAccessFilter } from './blockers.access'
import { isTeamLeadOfUser, teamLedAssigneeWhere } from '../../shared/lib/team-access'
import { notifyBlockerAssignee } from './blockers.notifications'
import { checkBlockerScope } from './blockers.scope'
import { blockerInclude, type ListBlockersCtx } from './blockers-list.service'

export {
  type ListBlockersCtx,
  getBlockerStats,
  listBlockers,
  getBlockerById,
  listBlockerDeliverableOptions,
} from './blockers-list.service'

async function logBlockerActivity(
  userId: string,
  blockerId: string,
  action: ActivityAction,
  description: string,
  metadata?: Record<string, unknown>,
) {
  try {
    await prisma.activityLog.create({
      data: {
        userId,
        action,
        entityType: 'BLOCKER',
        entityId: blockerId,
        description,
        metadata: metadata ?? {},
      },
    })
  } catch (err) {
    logger.error({ err, blockerId, action, userId }, 'blocker activity log failed')
  }
}

function computeResolvedAt(
  oldStatus: BlockerStatus,
  newStatus: BlockerStatus,
): Date | null | undefined {
  if (newStatus === 'RESOLVED' && oldStatus !== 'RESOLVED') return new Date()
  if (newStatus !== 'RESOLVED' && oldStatus === 'RESOLVED') return null
  return undefined
}

type CreateBlockerData = z.infer<typeof createBlockerSchema>
type UpdateBlockerData = z.infer<typeof updateBlockerSchema>

export async function createBlocker(ctx: ListBlockersCtx, body: CreateBlockerData) {
  const data = emptyToNull(body, [
    'blockerFrom',
    'description',
    'projectId',
    'accountId',
    'deliverableId',
  ])

  let assignedToId = data.assignedToId
  if (!assignedToId && ctx.role === 'CLIENT' && data.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: data.projectId },
      select: { createdById: true },
    })
    assignedToId = project?.createdById
  }
  if (!assignedToId) {
    return { blocker: null, reason: 'ASSIGNEE_REQUIRED' as const }
  }

  const scope = await checkBlockerScope(ctx, {
    assignedToId,
    projectId: data.projectId,
    accountId: data.accountId,
    deliverableId: data.deliverableId,
  })
  if (scope.denial) return { blocker: null, reason: scope.denial }

  const blocker = await prisma.blocker.create({
    data: {
      title: data.title,
      blockerFrom: data.blockerFrom ?? null,
      description: data.description ?? null,
      status: (data.status as BlockerStatus | undefined) ?? 'PENDING',
      dueDate: new Date(data.dueDate),
      assignedToId,
      assignedById: ctx.userId,
      projectId: scope.deliverableScope?.projectId ?? data.projectId ?? null,
      accountId:
        scope.deliverableScope?.accountId ??
        data.accountId ??
        scope.projectScope?.accountId ??
        null,
      deliverableId: data.deliverableId ?? null,
    },
    include: blockerInclude,
  })

  await logBlockerActivity(ctx.userId, blocker.id, 'CREATED', `Reported blocker "${blocker.title}"`)

  if (blocker.assignedToId) {
    await notifyBlockerAssignee(
      ctx.userId,
      blocker.assignedToId,
      blocker.id,
      blocker.description,
      blocker.projectId,
    )
  }

  return { blocker, reason: null }
}

export async function updateBlocker(ctx: ListBlockersCtx, id: string, body: UpdateBlockerData) {
  const accessFilter =
    ctx.role === 'CLIENT'
      ? { projectId: { in: [...(ctx.clientProjectIds ?? [])] } }
      : blockerAccessFilter(ctx.userId, ctx.role)
  const existing = await prisma.blocker.findFirst({
    where: { id, deletedAt: null, ...accessFilter },
  })

  if (!existing) return { blocker: null, reason: 'NOT_FOUND' as const }

  if (
    ctx.role === 'BUILDER' &&
    existing.assignedToId !== ctx.userId &&
    !(await isTeamLeadOfUser(ctx.userId, existing.assignedToId))
  ) {
    return { blocker: null, reason: 'FORBIDDEN' as const }
  }

  const data = emptyToNull(body, [
    'dueDate',
    'blockerFrom',
    'description',
    'projectId',
    'accountId',
    'deliverableId',
  ])

  const scope = await checkBlockerScope(ctx, {
    assignedToId: data.assignedToId,
    projectId: data.projectId,
    accountId: data.accountId,
    deliverableId: data.deliverableId,
  })
  if (scope.denial) return { blocker: null, reason: scope.denial }

  const updateData: Prisma.BlockerUncheckedUpdateInput = {}
  if (data.title !== undefined) updateData.title = data.title
  if (data.blockerFrom !== undefined) updateData.blockerFrom = data.blockerFrom ?? null
  if (data.description !== undefined) updateData.description = data.description ?? null
  if (data.dueDate !== undefined) updateData.dueDate = data.dueDate ? new Date(data.dueDate) : null
  if (data.status !== undefined) {
    const next = data.status as BlockerStatus
    updateData.status = next
    const resolvedAt = computeResolvedAt(existing.status, next)
    if (resolvedAt !== undefined) updateData.resolvedAt = resolvedAt
  }
  if (data.assignedToId !== undefined) updateData.assignedToId = data.assignedToId
  if (data.deliverableId !== undefined) updateData.deliverableId = data.deliverableId ?? null
  if (scope.deliverableScope) {
    updateData.projectId = scope.deliverableScope.projectId
    updateData.accountId = scope.deliverableScope.accountId
  } else {
    if (data.projectId !== undefined) updateData.projectId = data.projectId ?? null
    if (data.accountId !== undefined) {
      updateData.accountId = data.accountId ?? scope.projectScope?.accountId ?? null
    } else if (data.projectId !== undefined && scope.projectScope) {
      updateData.accountId = scope.projectScope.accountId
    }
  }

  const blocker = await prisma.blocker.update({
    where: { id },
    data: updateData,
    include: blockerInclude,
  })

  if (data.status && data.status !== existing.status) {
    const action: ActivityAction = data.status === 'RESOLVED' ? 'COMPLETED' : 'UPDATED'
    const description =
      data.status === 'RESOLVED' ? 'Marked blocker resolved' : `Changed status to ${data.status}`
    await logBlockerActivity(ctx.userId, id, action, description)
  }
  if (data.assignedToId && data.assignedToId !== existing.assignedToId) {
    await logBlockerActivity(ctx.userId, id, 'ASSIGNED', 'Reassigned blocker')
    await notifyBlockerAssignee(
      ctx.userId,
      data.assignedToId,
      blocker.id,
      blocker.description,
      blocker.projectId,
    )
  }

  return { blocker, reason: null }
}

export async function updateBlockerStatus(ctx: ListBlockersCtx, id: string, status: BlockerStatus) {
  const accessFilter =
    ctx.role === 'CLIENT'
      ? { projectId: { in: [...(ctx.clientProjectIds ?? [])] } }
      : blockerAccessFilter(ctx.userId, ctx.role)
  const existing = await prisma.blocker.findFirst({
    where: { id, deletedAt: null, ...accessFilter },
  })

  if (!existing) return { blocker: null, reason: 'NOT_FOUND' as const }

  if (
    ctx.role === 'BUILDER' &&
    existing.assignedToId !== ctx.userId &&
    !(await isTeamLeadOfUser(ctx.userId, existing.assignedToId))
  ) {
    return { blocker: null, reason: 'FORBIDDEN' as const }
  }

  const updateData: Prisma.BlockerUncheckedUpdateInput = { status }
  const resolvedAt = computeResolvedAt(existing.status, status)
  if (resolvedAt !== undefined) updateData.resolvedAt = resolvedAt

  const blocker = await prisma.blocker.update({
    where: { id },
    data: updateData,
    include: blockerInclude,
  })

  if (status !== existing.status) {
    const action: ActivityAction = status === 'RESOLVED' ? 'COMPLETED' : 'UPDATED'
    const description =
      status === 'RESOLVED' ? 'Marked blocker resolved' : `Changed status to ${status}`
    await logBlockerActivity(ctx.userId, id, action, description)
  }

  return { blocker, reason: null }
}

export async function deleteBlocker(
  ctx: ListBlockersCtx,
  id: string,
): Promise<{ reason: 'NOT_FOUND' | null }> {
  const { userId, role } = ctx

  const where: Prisma.BlockerWhereInput = { id, deletedAt: null }
  if (role === 'CLIENT') {
    where.projectId = { in: [...(ctx.clientProjectIds ?? [])] }
  } else if (isBdEquivalent(role)) {
    Object.assign(where, blockerAccessFilter(userId, role))
  } else if (role !== 'OWNER') {
    where.OR = [{ assignedById: userId }, teamLedAssigneeWhere(userId)]
  }

  const existing = await prisma.blocker.findFirst({ where })
  if (!existing) return { reason: 'NOT_FOUND' }

  await prisma.blocker.update({ where: { id }, data: { deletedAt: new Date() } })
  await logBlockerActivity(userId, id, 'DELETED', 'Deleted blocker')

  return { reason: null }
}
