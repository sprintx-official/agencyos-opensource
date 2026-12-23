import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { signAllAvatars } from '../../shared/lib/avatar'
import { prisma } from '../../shared/lib/prisma'

async function countUnreadByConversation(
  userId: string,
  conversationIds: string[],
): Promise<Map<string, number>> {
  const reads = await prisma.conversationRead.findMany({
    where: { userId, conversationId: { in: conversationIds } },
    select: { conversationId: true, lastReadAt: true },
  })
  const cursorById = new Map<string, Date>(
    reads.map((read: (typeof reads)[number]) => [read.conversationId, read.lastReadAt]),
  )
  const counts = await Promise.all(
    conversationIds.map(async (conversationId) => {
      const cursor = cursorById.get(conversationId)
      const count = await prisma.message.count({
        where: {
          conversationId,
          deletedAt: null,
          parentMessageId: null,
          senderId: { not: userId },
          ...(cursor ? { sentAt: { gt: cursor } } : {}),
        },
      })
      return [conversationId, count] as const
    }),
  )
  return new Map(counts)
}

type ClientConversationRow = {
  id: string
  messages: Record<string, unknown>[]
  [key: string]: unknown
}

export async function listClientConversations(userId: string) {
  const conversations = await prisma.conversation.findMany({
    where: {
      deletedAt: null,
      type: { in: ['DIRECT', 'CHANNEL'] },
      members: { some: { userId } },
    },
    include: {
      members: {
        select: {
          userId: true,
          user: {
            select: { id: true, firstName: true, lastName: true, avatarUrl: true },
          },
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
          externalSenderName: true,
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
  })
  const checked = await Promise.all(
    conversations.map(async (conversation: ClientConversationRow) => ({
      conversation,
      access: await checkConversationAccess(userId, 'CLIENT', conversation.id, 'read'),
    })),
  )
  const pinned = await prisma.userPinnedConversation.findMany({
    where: { userId },
    select: { conversationId: true },
  })
  const pinnedIds = new Set(pinned.map((item: { conversationId: string }) => item.conversationId))
  const accessible = checked.filter((item) => item.access.ok)
  const unread = await countUnreadByConversation(
    userId,
    accessible.map(({ conversation }) => conversation.id),
  )
  const data = accessible.map(({ conversation }) => {
    const { messages, ...rest } = conversation
    return {
      ...rest,
      isPinned: pinnedIds.has(conversation.id),
      lastMessage: messages[0] ?? null,
      unreadCount: unread.get(conversation.id) ?? 0,
    }
  })
  return signAllAvatars(data)
}

export function listClientContacts(clientUserId: string) {
  return prisma.clientChatContact.findMany({
    where: { clientUserId },
    include: {
      teamUser: {
        select: { id: true, firstName: true, lastName: true, avatarUrl: true, role: true },
      },
    },
    orderBy: { createdAt: 'asc' },
  })
}

export async function grantClientContact(input: { clientUserId: string; teamUserId: string }) {
  const select = { id: true, role: true, status: true, deletedAt: true }
  const [client, teamUser] = await Promise.all([
    prisma.user.findUnique({ where: { id: input.clientUserId }, select }),
    prisma.user.findUnique({ where: { id: input.teamUserId }, select }),
  ])
  if (!client || client.role !== 'CLIENT' || client.deletedAt || client.status !== 'ACTIVE') {
    return { ok: false as const, message: 'Invalid client user' }
  }
  if (
    !teamUser ||
    teamUser.role === 'CLIENT' ||
    teamUser.deletedAt ||
    teamUser.status !== 'ACTIVE'
  ) {
    return { ok: false as const, message: 'Invalid team user' }
  }
  const contact = await prisma.clientChatContact.upsert({
    where: { clientUserId_teamUserId: input },
    create: input,
    update: {},
  })
  return { ok: true as const, contact }
}

export function revokeClientContact(input: { clientUserId: string; teamUserId: string }) {
  return prisma.clientChatContact.deleteMany({ where: input })
}
