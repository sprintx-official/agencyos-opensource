import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

interface FeedRow {
  budget: Prisma.Decimal | null
  tip: Prisma.Decimal | null
  project: {
    id: string
    name: string
    account: { id: string; name: string; country: string | null; email: string | null } | null
  }
  [key: string]: unknown
}

export async function listFinanceDeliverables(params: { search?: string; limit: number }) {
  const { search, limit } = params
  const contains = { contains: search, mode: 'insensitive' } as const
  const where: Prisma.DeliverableWhereInput = {
    deletedAt: null,
    project: { deletedAt: null },
    ...(search && {
      OR: [
        { name: contains },
        { project: { name: contains } },
        { project: { account: { name: contains } } },
      ],
    }),
  }
  const rows = await prisma.deliverable.findMany({
    where,
    select: {
      id: true,
      name: true,
      billingType: true,
      budget: true,
      tip: true,
      bookingMonth: true,
      orderAcceptedOn: true,
      realDeadline: true,
      platformOrderId: true,
      orderType: true,
      createdAt: true,
      project: {
        select: {
          id: true,
          name: true,
          account: { select: { id: true, name: true, country: true, email: true } },
        },
      },
      salesChannel: { select: { name: true, platform: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })
  return (rows as FeedRow[]).map(({ project, budget, tip, ...rest }) => ({
    ...rest,
    budget: budget === null ? null : Number(budget),
    tip: tip === null ? null : Number(tip),
    project: { id: project.id, name: project.name },
    account: project.account,
  }))
}
