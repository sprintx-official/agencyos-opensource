import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { isBdEquivalent } from '@agencyos/types'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { decodeCursor, keysetWhere, paginateRows } from '../lib/pagination'
import { Prisma, OpportunityStatus, OpportunityType } from '@prisma/client'
import type { Platform } from '@prisma/client'

const inputSchema = z.object({
  accountId: z.string().uuid().optional(),
  opportunityId: z.string().uuid().optional(),
  status: z.array(z.nativeEnum(OpportunityStatus)).optional(),
  type: z.array(z.nativeEnum(OpportunityType)).optional(),
  descriptionChars: z.number().int().min(0).max(4000).default(300),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(200).default(50),
})

type Input = z.infer<typeof inputSchema>

interface OpportunityItem {
  id: string
  title: string
  description: string
  descriptionTruncated: boolean
  status: OpportunityStatus
  type: OpportunityType
  platform: Platform | null
  sourceUrl: string | null
  postedAt: string | null
  budget: string | null
  budgetType: string | null
  duration: string | null
  deliveryDays: number | null
  category: string | null
  subcategory: string | null
  conversationId: string | null
  accountId: string | null
}

type Output =
  | { items: OpportunityItem[]; totalCount: number; hasMore: boolean; nextCursor: string | null }
  | { opportunity: OpportunityItem }

function bdOpportunityWhere(userId: string, role: string): Prisma.OpportunityWhereInput {
  if (role === 'OWNER') return {}
  return { OR: [{ assignedToId: userId }, { account: { is: bdWhereClause(userId, role) } }] }
}

export const getOpportunitiesTool = defineTool<Input, Output>({
  name: 'get_opportunities',
  description:
    'List or fetch opportunities — platform jobs (Upwork, Fiverr…), inbound inquiries, or outbound inquiries (see the `type` field: JOB / INBOUND_INQUIRY / OUTBOUND_INQUIRY). Restricted to OWNER and BD roles. Omit `accountId` for a permission-scoped agency-wide list, or pass it to scope to one account. Filter with `status` (e.g. ["PURSUING"]), `type`. Bulk rows return descriptions truncated to `descriptionChars` (default 300) with a `descriptionTruncated` flag, plus `category`/`subcategory` so you can group by stored category and only read titles+snippets where category is null. Pass `opportunityId` to fetch a single opportunity with its FULL description. Never silently truncates the page chain: if `hasMore` is true, call again with `cursor` until false.',
  inputSchema,
  handler: async (input, ctx) => {
    if (ctx.role !== 'OWNER' && !isBdEquivalent(ctx.role)) {
      return makeError('access_denied', 'This tool is restricted to OWNER and BD roles')
    }

    if (input.opportunityId) {
      const op = await prisma.opportunity.findFirst({
        where: {
          id: input.opportunityId,
          deletedAt: null,
          ...bdOpportunityWhere(ctx.userId, ctx.role),
        },
        select: {
          id: true,
          title: true,
          description: true,
          status: true,
          type: true,
          platform: true,
          sourceUrl: true,
          postedAt: true,
          budget: true,
          budgetType: true,
          duration: true,
          deliveryDays: true,
          conversationId: true,
          accountId: true,
          category: true,
          subcategory: true,
        },
      })
      if (!op) return makeError('not_found', 'Opportunity not found or access denied')

      const detail: OpportunityItem = {
        id: op.id,
        title: op.title,
        description: op.description ?? '',
        descriptionTruncated: false,
        status: op.status,
        type: op.type,
        platform: op.platform,
        sourceUrl: op.sourceUrl,
        postedAt: op.postedAt?.toISOString() ?? null,
        budget: op.budget ? op.budget.toString() : null,
        budgetType: op.budgetType,
        duration: op.duration,
        deliveryDays: op.deliveryDays,
        category: op.category,
        subcategory: op.subcategory,
        conversationId: op.conversationId,
        accountId: op.accountId,
      }
      return makeOk({ opportunity: detail })
    }

    const baseAnd: Prisma.OpportunityWhereInput[] = [{ deletedAt: null }]

    if (input.accountId) {
      const account = await prisma.account.findFirst({
        where: { ...bdWhereClause(ctx.userId, ctx.role), id: input.accountId, deletedAt: null },
        select: { id: true },
      })
      if (!account) return makeError('not_found', 'Account not found or access denied')
      baseAnd.push({
        OR: [{ accountId: input.accountId }, { conversation: { accountId: input.accountId } }],
      })
    } else {
      const scope = bdOpportunityWhere(ctx.userId, ctx.role)
      if (Object.keys(scope).length > 0) baseAnd.push(scope)
    }

    if (input.status?.length) baseAnd.push({ status: { in: input.status } })
    if (input.type?.length) baseAnd.push({ type: { in: input.type } })

    const totalCount = await prisma.opportunity.count({ where: { AND: baseAnd } })

    const findAnd = [...baseAnd]
    if (input.cursor) {
      const decoded = decodeCursor(input.cursor)
      if (!decoded) return makeError('invalid_cursor', 'Invalid cursor format')
      findAnd.push(keysetWhere('createdAt', decoded) as Prisma.OpportunityWhereInput)
    }

    const opportunities = await prisma.opportunity.findMany({
      where: { AND: findAnd },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: input.limit,
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        type: true,
        platform: true,
        sourceUrl: true,
        postedAt: true,
        budget: true,
        budgetType: true,
        duration: true,
        deliveryDays: true,
        conversationId: true,
        accountId: true,
        category: true,
        subcategory: true,
        createdAt: true,
      },
    })

    const items: OpportunityItem[] = opportunities.map((op: (typeof opportunities)[number]) => {
      const full = op.description ?? ''
      const truncated = full.length > input.descriptionChars
      return {
        id: op.id,
        title: op.title,
        description: truncated ? full.slice(0, input.descriptionChars) : full,
        descriptionTruncated: truncated,
        status: op.status,
        type: op.type,
        platform: op.platform,
        sourceUrl: op.sourceUrl,
        postedAt: op.postedAt?.toISOString() ?? null,
        budget: op.budget ? op.budget.toString() : null,
        budgetType: op.budgetType,
        duration: op.duration,
        deliveryDays: op.deliveryDays,
        category: op.category,
        subcategory: op.subcategory,
        conversationId: op.conversationId,
        accountId: op.accountId,
      }
    })

    const { hasMore, nextCursor } = paginateRows(
      opportunities,
      input.limit,
      (o: (typeof opportunities)[number]) => ({ createdAt: o.createdAt.toISOString(), id: o.id }),
      totalCount,
    )

    return makeOk({ items, totalCount, hasMore, nextCursor })
  },
})
