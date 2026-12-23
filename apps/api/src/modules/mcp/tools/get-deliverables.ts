import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { projectRoleWhereClause } from '../../projects/projects.service'
import { decodeCursor, keysetWhere, paginateRows } from '../lib/pagination'
import type { DeliverableStatus, DeliverableOrderType } from '@prisma/client'
import { agencyOsEntityUrl } from '../lib/app-url'

const inputSchema = z
  .object({
    accountId: z.string().uuid().optional(),
    projectId: z.string().uuid().optional(),
    cursor: z.string().optional(),
    limit: z.number().int().min(1).max(200).default(50),
  })
  .refine((data) => (data.accountId ? !data.projectId : !!data.projectId), {
    message: 'Exactly one of accountId or projectId is required',
  })

type Input = z.infer<typeof inputSchema>

interface DeliverableItem {
  id: string
  appUrl: string
  projectId: string
  projectName: string
  name: string
  description: string | null
  status: DeliverableStatus
  orderType: DeliverableOrderType
  budgetHours: string | null
  realDeadline: string | null
  internalDeadline: string | null
  completedAt: string | null
  taskCount: number
}

type Output = {
  items: DeliverableItem[]
  totalCount: number
  hasMore: boolean
  nextCursor: string | null
}

export const getDeliverablesTool = defineTool<Input, Output>({
  name: 'get_deliverables',
  description:
    'List deliverables for an account or project. Provide exactly one of accountId or projectId. This tool never silently truncates. If hasMore is true, call again with cursor until it is false.',
  inputSchema,
  handler: async (input, ctx) => {
    const whereClause: Record<string, unknown> = { deletedAt: null }

    if (input.projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: input.projectId,
          deletedAt: null,
          ...projectRoleWhereClause(ctx.userId, ctx.role),
        },
        select: { id: true, accountId: true },
      })

      if (!project) {
        return makeError('not_found', 'Project not found or access denied')
      }

      whereClause.projectId = input.projectId
    } else if (input.accountId) {
      // Filter by accountId
      const account = await prisma.account.findFirst({
        where: {
          ...bdWhereClause(ctx.userId, ctx.role),
          id: input.accountId,
          deletedAt: null,
        },
        select: { id: true },
      })

      if (!account) {
        return makeError('not_found', 'Account not found or access denied')
      }

      whereClause.project = { accountId: input.accountId }
    }

    // Get total count
    const totalCount = await prisma.deliverable.count({ where: whereClause })

    // Build cursor where clause if needed
    let cursorWhere: Record<string, unknown> = {}
    if (input.cursor) {
      const decoded = decodeCursor(input.cursor)
      if (!decoded) {
        return makeError('invalid_cursor', 'Invalid cursor format')
      }
      cursorWhere = keysetWhere('createdAt', decoded)
    }

    // Fetch deliverables with project info and task count
    const deliverables = await prisma.deliverable.findMany({
      where: {
        ...whereClause,
        ...cursorWhere,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: input.limit,
      include: {
        project: { select: { id: true, name: true } },
        _count: {
          select: {
            tasks: { where: { deletedAt: null } },
          },
        },
      },
    })

    // Map to response shape
    const items: DeliverableItem[] = deliverables.map(
      (deliverable: (typeof deliverables)[number]) => ({
        id: deliverable.id,
        appUrl: agencyOsEntityUrl({
          type: 'deliverable',
          id: deliverable.id,
          projectId: deliverable.projectId,
        }),
        projectId: deliverable.projectId,
        projectName: deliverable.project.name,
        name: deliverable.name,
        description: deliverable.description,
        status: deliverable.status,
        orderType: deliverable.orderType,
        budgetHours: deliverable.budgetHours ? deliverable.budgetHours.toString() : null,
        realDeadline: deliverable.realDeadline?.toISOString() ?? null,
        internalDeadline: deliverable.internalDeadline?.toISOString() ?? null,
        completedAt: deliverable.completedAt?.toISOString() ?? null,
        taskCount: deliverable._count.tasks,
      }),
    )

    const { hasMore, nextCursor } = paginateRows(
      deliverables,
      input.limit,
      (d: (typeof deliverables)[number]) => ({ createdAt: d.createdAt.toISOString(), id: d.id }),
      totalCount,
    )

    return makeOk({
      items,
      totalCount,
      hasMore,
      nextCursor,
    })
  },
})
