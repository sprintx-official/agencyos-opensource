import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { agentMessageContent } from '../../import/import.agent-review'
import { hasFullOwnerReadAccess } from '../lib/owner-read-access'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { decodeCursor, keysetWhere, paginateRows } from '../lib/pagination'
import { agencyOsEntityUrl } from '../lib/app-url'

const inputSchema = z.object({
  accountId: z.string().uuid(),
  scope: z.enum(['external', 'internal', 'all']).default('all'),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(200).default(50),
})

type Input = z.infer<typeof inputSchema>

interface ConversationItem {
  id: string
  appUrl: string
  type: 'IMPORTED' | 'PROJECT_CHAT'
  scope: 'external' | 'internal'
  title: string | null
  platform: string | null
  accountHandle: string | null
  project: { id: string; name: string } | null
  messageCount: number
  lastMessageAt: string | null
  lastMessagePreview: string | null
}

type Output = {
  items: ConversationItem[]
  totalCount: number
  hasMore: boolean
  nextCursor: string | null
}

export const getConversationsTool = defineTool<Input, Output>({
  name: 'get_conversations',
  description:
    'List conversations (external imported chats or internal project chats) for an account. CHANNEL-type conversations are excluded. This tool never silently truncates. If hasMore is true, call again with cursor until it is false.',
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

    // Build type filter based on scope
    const typeFilter =
      input.scope === 'external'
        ? { type: 'IMPORTED' as const }
        : input.scope === 'internal'
          ? { type: 'PROJECT_CHAT' as const }
          : { type: { in: ['IMPORTED', 'PROJECT_CHAT'] as const } }

    // Get total count
    const totalCount = await prisma.conversation.count({
      where: {
        accountId: input.accountId,
        deletedAt: null,
        ...typeFilter,
      },
    })

    // Build cursor where clause if needed
    let cursorWhere: Record<string, unknown> = {}
    if (input.cursor) {
      const decoded = decodeCursor(input.cursor)
      if (!decoded) {
        return makeError('invalid_cursor', 'Invalid cursor format')
      }
      cursorWhere = keysetWhere('updatedAt', decoded)
    }

    // Fetch conversations
    const conversations = await prisma.conversation.findMany({
      where: {
        accountId: input.accountId,
        deletedAt: null,
        ...typeFilter,
        ...cursorWhere,
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: input.limit,
      select: {
        id: true,
        type: true,
        title: true,
        platform: true,
        accountHandle: true,
        projectId: true,
        updatedAt: true,
        _count: { select: { messages: { where: { deletedAt: null } } } },
      },
    })

    // Fetch project names for conversations that have projectId
    const projectIds = conversations
      .map((c: { projectId: string | null }) => c.projectId)
      .filter((id: string | null): id is string => id !== null)
    const projectMap = new Map<string, string>()
    if (projectIds.length > 0) {
      const projects = await prisma.project.findMany({
        where: { id: { in: projectIds } },
        select: { id: true, name: true },
      })
      projects.forEach((p: { id: string; name: string }) => projectMap.set(p.id, p.name))
    }

    // Fetch last message for each conversation
    const lastMessages = await Promise.all(
      conversations.map((c: { id: string }) =>
        prisma.message.findFirst({
          where: { conversationId: c.id, deletedAt: null },
          orderBy: { sentAt: 'desc' },
          select: { sentAt: true, content: true, metadata: true },
        }),
      ),
    )

    // Map to response shape
    const items: ConversationItem[] = conversations.map((c: any, idx: number) => {
      const lastMsg = lastMessages[idx]
      return {
        id: c.id,
        appUrl: agencyOsEntityUrl({ type: 'conversation', id: c.id }),
        type: c.type,
        scope: c.type === 'IMPORTED' ? 'external' : 'internal',
        title: c.title,
        platform: c.platform,
        accountHandle: c.accountHandle,
        project: c.projectId ? { id: c.projectId, name: projectMap.get(c.projectId) || '' } : null,
        messageCount: c._count.messages,
        lastMessageAt: lastMsg?.sentAt ? lastMsg.sentAt.toISOString() : null,
        lastMessagePreview: lastMsg
          ? ((hasFullOwnerReadAccess(ctx)
              ? lastMsg.content
              : agentMessageContent({ ...lastMsg, conversationType: c.type })
            )?.slice(0, 80) ?? null)
          : null,
      }
    })

    const { hasMore, nextCursor } = paginateRows(
      conversations,
      input.limit,
      (c: (typeof conversations)[number]) => ({ createdAt: c.updatedAt.toISOString(), id: c.id }),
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
