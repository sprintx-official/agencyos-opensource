import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { agencyOsEntityUrl } from '../lib/app-url'

const inputSchema = z.object({
  accountId: z.string().uuid(),
})

type Input = z.infer<typeof inputSchema>
type Output = {
  id: string
  appUrl: string
  name: string
  email: string | null
  phone: string | null
  status: string
  direction: string | null
  country: string | null
  source: string | null
  notes: string | null
  links: string[]
  salesChannel: { id: string; name: string } | null
  estimatedValue: string | null
  lastContactedAt: string | null
  lostReason: string | null
  nextStep: string | null
  nextStepDueAt: string | null
  platforms: string[]
  createdAt: string
  updatedAt: string
}

export const getAccountTool = defineTool<Input, Output>({
  name: 'get_account',
  description:
    'Fetch the full record for one account. Call this after resolve_account when you need details (notes, links, status, sales channel, lostReason, nextStep, etc.).',
  inputSchema,
  handler: async (input, ctx) => {
    const account = await prisma.account.findFirst({
      where: {
        ...bdWhereClause(ctx.userId, ctx.role),
        id: input.accountId,
        deletedAt: null,
      },
      include: {
        salesChannel: { select: { id: true, name: true } },
      },
    })
    if (!account) {
      return makeError('not_found', 'Account not found or no access')
    }
    return makeOk({
      id: account.id,
      appUrl: agencyOsEntityUrl({ type: 'account', id: account.id }),
      name: account.name,
      email: account.email,
      phone: account.phone,
      status: account.status,
      direction: account.direction,
      country: account.country,
      source: account.source,
      notes: account.notes,
      links: account.links,
      salesChannel: account.salesChannel,
      estimatedValue: account.estimatedValue ? account.estimatedValue.toString() : null,
      lastContactedAt: account.lastContactDate?.toISOString() ?? null,
      lostReason: (account as { lostReason?: string | null }).lostReason ?? null,
      nextStep: account.nextStep,
      nextStepDueAt: account.nextStepDueAt?.toISOString() ?? null,
      platforms: account.platforms,
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    })
  },
})
