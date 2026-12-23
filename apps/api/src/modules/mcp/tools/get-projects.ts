import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { decodeCursor, keysetWhere, paginateRows } from '../lib/pagination'
import type { ProjectStatus } from '@prisma/client'
import { agencyOsEntityUrl } from '../lib/app-url'

const inputSchema = z.object({
  accountId: z.string().uuid(),
  status: z
    .enum(['PENDING', 'IN_PROGRESS', 'REVIEW', 'COMPLETED', 'ON_HOLD', 'CANCELLED'])
    .array()
    .optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(200).default(50),
})

type Input = z.infer<typeof inputSchema>

interface ProjectItem {
  id: string
  appUrl: string
  name: string
  status: ProjectStatus
  createdAt: string
  updatedAt: string
  leadBuilder: { id: string; name: string } | null
  deliverableCount: number
  openTasksCount: number
}

type Output = {
  items: ProjectItem[]
  totalCount: number
  hasMore: boolean
  nextCursor: string | null
}

export const getProjectsTool = defineTool<Input, Output>({
  name: 'get_projects',
  description:
    'List projects for an account with optional status filtering. This tool never silently truncates. If hasMore is true, call again with cursor until it is false.',
  inputSchema,
  handler: async (input, ctx) => {
    // Access gate: verify user can access this account via BD clause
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

    // Build status filter
    const statusFilter =
      input.status && input.status.length > 0
        ? { status: { in: input.status as ProjectStatus[] } }
        : {}

    // Get total count
    const totalCount = await prisma.project.count({
      where: {
        accountId: input.accountId,
        deletedAt: null,
        ...statusFilter,
      },
    })

    // Build cursor where clause if needed
    let cursorWhere: Record<string, unknown> = {}
    if (input.cursor) {
      const decoded = decodeCursor(input.cursor)
      if (!decoded) {
        return makeError('invalid_cursor', 'Invalid cursor format')
      }
      cursorWhere = keysetWhere('createdAt', decoded)
    }

    // Fetch projects with lead builder and counts
    const projects = await prisma.project.findMany({
      where: {
        accountId: input.accountId,
        deletedAt: null,
        ...statusFilter,
        ...cursorWhere,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: input.limit,
      include: {
        members: {
          where: { role: 'LEAD_BUILDER' },
          take: 1,
          include: { user: { select: { id: true, firstName: true, lastName: true } } },
        },
        _count: {
          select: {
            deliverables: true,
            tasks: {
              where: { status: { not: 'DONE' }, deletedAt: null },
            },
          },
        },
      },
    })

    // Map to response shape
    const items: ProjectItem[] = projects.map((project: (typeof projects)[number]) => ({
      id: project.id,
      appUrl: agencyOsEntityUrl({ type: 'project', id: project.id }),
      name: project.name,
      status: project.status,
      createdAt: project.createdAt.toISOString(),
      updatedAt: project.updatedAt.toISOString(),
      leadBuilder:
        project.members.length > 0 && project.members[0]?.user
          ? {
              id: project.members[0].user.id,
              name: `${project.members[0].user.firstName} ${project.members[0].user.lastName}`.trim(),
            }
          : null,
      deliverableCount: project._count.deliverables,
      openTasksCount: project._count.tasks,
    }))

    const { hasMore, nextCursor } = paginateRows(
      projects,
      input.limit,
      (p: (typeof projects)[number]) => ({ createdAt: p.createdAt.toISOString(), id: p.id }),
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
