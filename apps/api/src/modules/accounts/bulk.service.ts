import { effectiveRole } from '../../shared/access/access-state'
import { prisma } from '../../shared/lib/prisma'
import type { Prisma, AccountStatus } from '@prisma/client'
import { bdWhereClause } from './accounts.service'
import { BuilderNotAssignableError } from './assignments.service'

type Ctx = { userId: string; role: string }

export async function bulkUpdateStatus(ctx: Ctx, ids: string[], status: AccountStatus) {
  const accessFilter = bdWhereClause(ctx.userId, ctx.role)
  const result = await prisma.account.updateMany({
    where: { id: { in: ids }, deletedAt: null, ...accessFilter },
    data: { status },
  })
  return result.count
}

export async function bulkAssign(ctx: Ctx, ids: string[], assigneeId: string) {
  const assignee = await prisma.user.findUnique({
    where: { id: assigneeId },
    select: { role: true },
  })
  if (assignee && effectiveRole(assigneeId, assignee.role, 'accounts') === 'BUILDER') {
    throw new BuilderNotAssignableError()
  }
  const accessFilter = bdWhereClause(ctx.userId, ctx.role)
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const allowed = await tx.account.findMany({
      where: { id: { in: ids }, ...accessFilter },
      select: { id: true, createdById: true },
    })
    const allowedIds = allowed.map((a: { id: string }) => a.id)
    if (allowedIds.length === 0) return 0
    await tx.account.updateMany({
      where: { id: { in: allowedIds } },
      data: { primaryOwnerId: assigneeId },
    })
    const idsNeedingAssignment = allowed
      .filter((a: { createdById: string }) => a.createdById !== assigneeId)
      .map((a: { id: string }) => a.id)
    if (idsNeedingAssignment.length > 0) {
      await tx.accountAssignment.createMany({
        data: idsNeedingAssignment.map((accountId: string) => ({
          accountId,
          userId: assigneeId,
        })),
        skipDuplicates: true,
      })
    }
    return allowedIds.length
  })
}

export async function bulkTag(ctx: Ctx, ids: string[], tagId: string) {
  const accessFilter = bdWhereClause(ctx.userId, ctx.role)
  // Narrow to only accounts this user is allowed to modify
  const allowed = await prisma.account.findMany({
    where: { id: { in: ids }, ...accessFilter },
    select: { id: true },
  })
  const allowedIds = allowed.map((a: { id: string }) => a.id)
  if (allowedIds.length === 0) return 0
  const result = await prisma.accountTag.createMany({
    data: allowedIds.map((accountId: string) => ({ accountId, tagId })),
    skipDuplicates: true,
  })
  return result.count
}

export async function bulkDelete(ctx: Ctx, ids: string[]) {
  const accessFilter = bdWhereClause(ctx.userId, ctx.role)
  const result = await prisma.account.updateMany({
    where: { id: { in: ids }, deletedAt: null, ...accessFilter },
    data: { deletedAt: new Date() },
  })
  return result.count
}
