import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { decodeCursor, keysetWhere, paginateRows } from '../lib/pagination'

const inputSchema = z.object({
  accountId: z.string().uuid(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(200).default(50),
})

type Input = z.infer<typeof inputSchema>

interface ContactItem {
  id: string
  name: string
  role: string | null
  email: string | null
  phone: string | null
  isPrimary: boolean
  createdAt: string
}

type Output = {
  items: ContactItem[]
  totalCount: number
  hasMore: boolean
  nextCursor: string | null
}

export const getContactsTool = defineTool<Input, Output>({
  name: 'get_contacts',
  description:
    'List account contacts with pagination. This tool never silently truncates. If hasMore is true, call again with cursor until it is false.',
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

    // Get total count
    const totalCount = await prisma.accountContact.count({
      where: {
        accountId: input.accountId,
        deletedAt: null,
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

    // Fetch contacts (DESC by createdAt for newest first)
    const contacts = await prisma.accountContact.findMany({
      where: {
        accountId: input.accountId,
        deletedAt: null,
        ...cursorWhere,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: input.limit,
    })

    // Map to response shape
    const items: ContactItem[] = contacts.map((contact: (typeof contacts)[number]) => ({
      id: contact.id,
      name: contact.name,
      role: contact.role,
      email: contact.email,
      phone: contact.phone,
      isPrimary: contact.isPrimary,
      createdAt: contact.createdAt.toISOString(),
    }))

    const { hasMore, nextCursor } = paginateRows(
      contacts,
      input.limit,
      (c: (typeof contacts)[number]) => ({ createdAt: c.createdAt.toISOString(), id: c.id }),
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
