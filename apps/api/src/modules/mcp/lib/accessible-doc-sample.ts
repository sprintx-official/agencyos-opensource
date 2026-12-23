import type { Prisma } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { filterAccessibleDocIds } from '../../docs/docs.access.service'
import type { ToolContext } from '../mcp.tool-wrapper'

export async function accessibleDocSample(
  ctx: Pick<ToolContext, 'userId' | 'role'>,
  where: Prisma.DocWhereInput,
  take: number,
) {
  const rows: { id: string }[] = await prisma.doc.findMany({ where, select: { id: true } })
  const allowed = await filterAccessibleDocIds(
    ctx.userId,
    rows.map((row) => row.id),
    ctx.role,
  )
  const items =
    allowed.size === 0
      ? []
      : await prisma.doc.findMany({
          where: { id: { in: [...allowed] } },
          orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
          take,
        })
  return { totalCount: allowed.size, items }
}
