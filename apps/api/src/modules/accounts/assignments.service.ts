import type { Prisma } from '@prisma/client'
import { effectiveRole } from '../../shared/access/access-state'
import { prisma } from '../../shared/lib/prisma'

export class BuilderNotAssignableError extends Error {
  constructor() {
    super('Builders cannot be assigned to accounts')
    this.name = 'BuilderNotAssignableError'
  }
}

export async function addAssignment(accountId: string, userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } })
  // A custom role with Accounts is stored as a builder but works accounts.
  if (user && effectiveRole(userId, user.role, 'accounts') === 'BUILDER') {
    throw new BuilderNotAssignableError()
  }
  return prisma.accountAssignment.create({
    data: { accountId, userId },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          avatarUrl: true,
          email: true,
          role: true,
        },
      },
    },
  })
}

export async function removeAssignment(accountId: string, userId: string) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const account = await tx.account.findUnique({
      where: { id: accountId },
      select: { primaryOwnerId: true, createdById: true },
    })
    if (account?.primaryOwnerId === userId) {
      await tx.account.update({
        where: { id: accountId },
        data: { primaryOwnerId: account.createdById },
      })
    }
    return tx.accountAssignment.delete({
      where: { accountId_userId: { accountId, userId } },
    })
  })
}
