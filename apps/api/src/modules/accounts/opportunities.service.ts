import { prisma } from '../../shared/lib/prisma'

export async function listAccountOpportunities(accountId: string) {
  return prisma.opportunity.findMany({
    where: { accountId, deletedAt: null },
    select: {
      id: true,
      title: true,
      description: true,
      type: true,
      status: true,
      budget: true,
      postedAt: true,
      lostReason: true,
      lostNote: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
  })
}
