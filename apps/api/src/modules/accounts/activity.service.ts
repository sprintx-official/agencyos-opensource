import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'

export async function listActivity(accountId: string, page = 1, limit = 10) {
  const skip = (page - 1) * limit
  const where = { entityType: 'CLIENT' as const, entityId: accountId }

  const [rows, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: { user: { select: USER_PUBLIC_SELECT } },
    }),
    prisma.activityLog.count({ where }),
  ])

  return {
    data: rows.map((r: (typeof rows)[number]) => ({
      id: r.id,
      action: r.action,
      description: r.description,
      metadata: r.metadata,
      createdAt: r.createdAt,
      user: r.user ? { id: r.user.id, firstName: r.user.firstName } : null,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}
