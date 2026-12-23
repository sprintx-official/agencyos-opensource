import { prisma } from '../../shared/lib/prisma'
import { ConversationType, Platform, Prisma } from '@prisma/client'
import { logger } from '../../shared/lib/logger'
import { signAllAvatars } from '../../shared/lib/avatar'
import { conversationVisibilityWhere } from '../../shared/lib/conversation-visibility'
import { conversationSyncFields } from './import.conversations-list-sync'

const CONVERSATION_LIST_INCLUDE = {
  account: { select: { id: true, name: true } },
  project: { select: { id: true, name: true, status: true, avatarUrl: true } },
  salesChannel: {
    select: { id: true, name: true, platform: true, url: true, imageUrl: true, type: true },
  },
  createdBy: { select: { id: true, firstName: true, lastName: true } },
  meetingSchedules: {
    where: { deletedAt: null },
    select: { title: true },
    take: 1,
  },
  members: {
    select: {
      userId: true,
      user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
    },
  },
  messages: {
    where: { deletedAt: null },
    orderBy: { sentAt: 'desc' },
    take: 1,
    select: {
      id: true,
      content: true,
      sentAt: true,
      senderType: true,
      messageType: true,
      externalSenderName: true,
      attachments: { take: 1, orderBy: { createdAt: 'asc' }, select: { mimeType: true } },
      _count: { select: { attachments: true } },
    },
  },
  _count: { select: { messages: { where: { deletedAt: null } } } },
} satisfies Prisma.ConversationInclude

type LastMessageRow = {
  _count: { attachments: number }
  attachments?: { mimeType: string }[]
  [k: string]: unknown
}

export function toLastMessage(row: unknown) {
  if (!row) return null
  const { _count, attachments, ...rest } = row as LastMessageRow
  return {
    ...rest,
    attachmentCount: _count.attachments,
    attachmentMimeType: attachments?.[0]?.mimeType ?? null,
  }
}

export type ConversationScope = 'internal' | 'imported'

type ConvRow = {
  id: string
  createdAt: Date
  messages: unknown[]
  _count: { messages: number }
  [k: string]: unknown
}

export function conversationListTitle(conversation: {
  type: unknown
  title: string | null
  meetingSchedules?: Array<{ title: string }>
}): string | null {
  if (conversation.type === 'CHANNEL' && conversation.meetingSchedules?.[0]?.title) {
    return conversation.meetingSchedules[0].title
  }
  return conversation.title
}

async function buildReadCursors(
  userId: string,
  conversations?: Array<{ id: string; createdAt: Date }>,
): Promise<Map<string, Date>> {
  const conversationIds = conversations?.map((conversation) => conversation.id)
  const scope = conversationIds ? { conversationId: { in: conversationIds } } : {}
  const [reads, members] = await Promise.all([
    prisma.conversationRead.findMany({
      where: { userId, ...scope },
      select: { conversationId: true, lastReadAt: true },
    }),
    prisma.conversationMember.findMany({
      where: { userId, ...scope },
      select: { conversationId: true, addedAt: true },
    }),
  ])
  const cursorByConv = new Map<string, Date>(
    conversations?.map((conversation) => [conversation.id, conversation.createdAt]) ?? [],
  )
  for (const m of members as { conversationId: string; addedAt: Date }[]) {
    cursorByConv.set(m.conversationId, m.addedAt)
  }
  for (const r of reads as { conversationId: string; lastReadAt: Date }[]) {
    cursorByConv.set(r.conversationId, r.lastReadAt)
  }
  return cursorByConv
}

function unreadFiltersFromCursors(
  cursorByConv: Map<string, Date>,
  userId: string,
): Prisma.MessageWhereInput[] {
  return [...cursorByConv].map(([conversationId, cursor]) => ({
    conversationId,
    OR: [{ senderId: { not: userId } }, { senderId: null }],
    deletedAt: null,
    createdAt: { gt: cursor },
  }))
}

async function computeUnreadCounts(rows: ConvRow[], userId: string): Promise<Map<string, number>> {
  const result = new Map<string, number>()
  try {
    const cursorByConv = await buildReadCursors(
      userId,
      rows.map((conversation) => ({
        id: conversation.id,
        createdAt: conversation.createdAt,
      })),
    )
    const filters = unreadFiltersFromCursors(cursorByConv, userId)
    if (filters.length > 0) {
      const counts = await prisma.message.groupBy({
        by: ['conversationId'],
        where: { OR: filters },
        _count: { _all: true },
      })
      for (const c of counts as { conversationId: string; _count: { _all: number } }[]) {
        result.set(c.conversationId, c._count._all)
      }
    }
  } catch (err) {
    logger.error({ err }, 'unread count computation failed; returning zeros')
  }
  return result
}

export async function computeUnreadTotal(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } })
  if (!user) return 0
  const rows = (await prisma.conversation.findMany({
    where: {
      deletedAt: null,
      type: { in: ['DIRECT', 'CHANNEL', 'PROJECT_CHAT'] },
      ...conversationVisibilityWhere(userId, user.role),
    },
    select: { id: true, createdAt: true },
  })) as ConvRow[]
  const counts = await computeUnreadCounts(rows, userId)
  return [...counts.values()].reduce((sum, n) => sum + n, 0)
}

export async function getUnreadConversationIds(userId: string): Promise<string[]> {
  try {
    const cursorByConv = await buildReadCursors(userId)
    if (cursorByConv.size === 0) return []
    const filters = unreadFiltersFromCursors(cursorByConv, userId)
    const counts = await prisma.message.groupBy({
      by: ['conversationId'],
      where: { OR: filters },
      _count: { _all: true },
    })
    return counts.map((c: { conversationId: string }) => c.conversationId)
  } catch (err) {
    logger.error({ err }, 'unread conversation id lookup failed; treating as none unread')
    return []
  }
}

export async function listConversations(params: {
  role: string
  userId: string
  page: number
  limit: number
  scope?: ConversationScope
  filter?: 'unread' | 'pinned'
  accountId?: string
  includeProjectChats?: boolean
  projectId?: string
  platform?: string
  search?: string
  types?: ConversationType[]
}) {
  const {
    role,
    userId,
    page,
    limit,
    scope,
    filter,
    accountId,
    includeProjectChats,
    projectId,
    platform,
    search,
    types,
  } = params
  const skip = (page - 1) * limit
  const where: Prisma.ConversationWhereInput = {
    deletedAt: null,
    ...conversationVisibilityWhere(userId, role),
  }

  const pinnedRows = await prisma.userPinnedConversation.findMany({
    where: { userId },
    select: { conversationId: true },
  })
  const pinnedSet = new Set<string>(
    pinnedRows.map((r: { conversationId: string }) => r.conversationId),
  )

  if (accountId && !includeProjectChats) where.accountId = accountId
  if (projectId) where.projectId = projectId
  if (platform) where.platform = platform as Platform

  const andFilters: Prisma.ConversationWhereInput[] = []
  if (accountId && includeProjectChats) {
    andFilters.push({ OR: [{ accountId }, { project: { accountId } }] })
  }
  if (scope === 'internal') {
    andFilters.push({ type: { in: ['CHANNEL', 'DIRECT', 'PROJECT_CHAT'] } })
  } else if (scope === 'imported') {
    andFilters.push({ type: 'IMPORTED' })
  }
  if (types?.length) {
    andFilters.push({ type: { in: types } })
  }
  if (filter === 'pinned') {
    andFilters.push({ id: { in: [...pinnedSet] } })
  } else if (filter === 'unread') {
    andFilters.push({ id: { in: await getUnreadConversationIds(userId) } })
  }
  const trimmedSearch = search?.trim()
  if (trimmedSearch) {
    const contains = { contains: trimmedSearch, mode: 'insensitive' as const }
    andFilters.push({
      OR: [
        { account: { name: contains } },
        { project: { name: contains } },
        { title: contains },
        { meetingSchedules: { some: { title: contains, deletedAt: null } } },
        {
          type: 'DIRECT',
          members: {
            some: {
              userId: { not: userId },
              user: { OR: [{ firstName: contains }, { lastName: contains }] },
            },
          },
        },
      ],
    })
  }
  if (andFilters.length > 0) where.AND = andFilters

  const [conversations, total] = await Promise.all([
    prisma.conversation.findMany({
      where,
      include: CONVERSATION_LIST_INCLUDE,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.conversation.count({ where }),
  ])

  let extraPinned: typeof conversations = []
  if (page === 1 && !filter && pinnedSet.size > 0) {
    const present = new Set(conversations.map((c: { id: string }) => c.id))
    const missing = [...pinnedSet].filter((id) => !present.has(id))
    if (missing.length > 0) {
      extraPinned = await prisma.conversation.findMany({
        where: { ...where, id: { in: missing } },
        include: CONVERSATION_LIST_INCLUDE,
        orderBy: { updatedAt: 'desc' },
      })
    }
  }

  const convRows = [...extraPinned, ...conversations] as ConvRow[]
  const unreadByConv = await computeUnreadCounts(convRows, userId)
  const syncByConv = await conversationSyncFields(convRows as never, userId)

  const data = convRows.map((conv) => {
    const {
      messages,
      _count,
      members,
      meetingSchedules,
      msgSeq: _msgSeq,
      ...rest
    } = conv as ConvRow & {
      msgSeq?: bigint
      type: unknown
      title: string | null
      meetingSchedules?: Array<{ title: string }>
      members?: {
        userId: string
        user: { id: string; firstName: string; lastName: string; avatarUrl: string | null }
      }[]
    }
    void _msgSeq
    return {
      ...rest,
      title: conversationListTitle({ ...rest, meetingSchedules }),
      isPinned: pinnedSet.has(conv.id),
      members: members?.map((m) => ({ userId: m.userId, user: m.user })) ?? [],
      lastMessage: toLastMessage(messages[0]),
      messageCount: _count.messages,
      unreadCount: unreadByConv.get(conv.id) ?? 0,
      ...syncByConv.get(conv.id),
    }
  })

  return { data: await signAllAvatars(data), total }
}
