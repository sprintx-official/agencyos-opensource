import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

export async function computeUnreadCounts(
  userId: string,
  projectIds: string[],
): Promise<Record<string, number>> {
  if (projectIds.length === 0) return {}

  const notifRows = await prisma.notification.groupBy({
    by: ['projectId'],
    where: { userId, isRead: false, projectId: { in: projectIds } },
    _count: { _all: true },
  })
  const notifByProject = new Map<string, number>()
  for (const r of notifRows) {
    if (r.projectId) notifByProject.set(r.projectId, r._count._all)
  }

  const conversationSelect = {
    id: true,
    projectId: true,
    reads: {
      where: { userId },
      select: { lastReadAt: true },
    },
  } satisfies Prisma.ConversationSelect

  const conversations = await prisma.conversation.findMany({
    where: { projectId: { in: projectIds }, deletedAt: null },
    select: conversationSelect,
  })

  type ConversationRow = Prisma.ConversationGetPayload<{ select: typeof conversationSelect }>

  const cursorByConversation = new Map<string, Date>()
  for (const conv of conversations) {
    const cursor = conv.reads[0]?.lastReadAt
    if (cursor) cursorByConversation.set(conv.id, cursor)
  }

  const msgByProject = new Map<string, number>()
  if (cursorByConversation.size > 0) {
    const minCursor = new Date(
      Math.min(...Array.from(cursorByConversation.values(), (d) => d.getTime())),
    )
    const conversationById = new Map<string, ConversationRow>(
      conversations.map((conv: ConversationRow) => [conv.id, conv]),
    )

    const messages = await prisma.message.findMany({
      where: {
        conversationId: { in: Array.from(cursorByConversation.keys()) },
        senderId: { not: userId },
        deletedAt: null,
        createdAt: { gt: minCursor },
      },
      select: { conversationId: true, createdAt: true },
    })

    for (const msg of messages) {
      const cursor = cursorByConversation.get(msg.conversationId)
      if (!cursor || msg.createdAt <= cursor) continue
      const projectId = conversationById.get(msg.conversationId)?.projectId
      if (projectId) {
        msgByProject.set(projectId, (msgByProject.get(projectId) ?? 0) + 1)
      }
    }
  }

  const result: Record<string, number> = {}
  for (const id of projectIds) {
    result[id] = (notifByProject.get(id) ?? 0) + (msgByProject.get(id) ?? 0)
  }
  return result
}
