import { checkConversationAccess } from '../../shared/lib/conversation-access'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'

const RESULT_LIMIT = 50
const BATCH_SIZE = 100
const MAX_BATCHES = 5

type SearchCandidate = {
  conversationId: string
  conversation: {
    id: string
    type: string
    title: string | null
    projectId: string | null
    project: { name: string } | null
    members: Array<{
      userId: string
      user: { firstName: string | null; lastName: string | null }
    }>
  }
  [key: string]: unknown
}

function conversationKind(type: string) {
  if (type === 'CHANNEL') return 'channel'
  if (type === 'DIRECT') return 'dm'
  if (type === 'IMPORTED') return 'imported'
  return 'project'
}

function toResult(message: SearchCandidate, viewerId: string) {
  const { conversation, ...messageData } = message
  const other = conversation.members.find((member) => member.userId !== viewerId)
  const directTitle = other
    ? [other.user.firstName, other.user.lastName].filter(Boolean).join(' ')
    : null
  return {
    message: messageData,
    conversation: {
      id:
        conversation.type === 'PROJECT_CHAT'
          ? (conversation.projectId ?? conversation.id)
          : conversation.id,
      kind: conversationKind(conversation.type),
      title: conversation.project?.name ?? conversation.title ?? directTitle ?? 'Conversation',
    },
  }
}

export async function searchAccessibleMessages(
  viewer: { userId: string; role: string },
  query: string,
) {
  const access = new Map<string, boolean>()
  const results: ReturnType<typeof toResult>[] = []
  for (let batch = 0; batch < MAX_BATCHES && results.length < RESULT_LIMIT; batch += 1) {
    const candidates: SearchCandidate[] = await prisma.message.findMany({
      where: {
        deletedAt: null,
        parentMessageId: null,
        content: { contains: query, mode: 'insensitive' },
      },
      include: {
        sender: { select: USER_PUBLIC_SELECT },
        attachments: true,
        reactions: { include: { user: { select: USER_PUBLIC_SELECT } } },
        conversation: {
          select: {
            id: true,
            type: true,
            title: true,
            projectId: true,
            project: { select: { name: true } },
            members: {
              select: { userId: true, user: { select: { firstName: true, lastName: true } } },
            },
          },
        },
      },
      orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
      skip: batch * BATCH_SIZE,
      take: BATCH_SIZE,
    })
    for (const message of candidates) {
      if (!access.has(message.conversationId)) {
        const result = await checkConversationAccess(
          viewer.userId,
          viewer.role,
          message.conversationId,
          'read',
        )
        access.set(message.conversationId, result.ok)
      }
      if (access.get(message.conversationId)) results.push(toResult(message, viewer.userId))
      if (results.length === RESULT_LIMIT) break
    }
    if (candidates.length < BATCH_SIZE) break
  }
  return results
}
