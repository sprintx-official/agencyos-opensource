import type { Prisma } from '@prisma/client'
import { prisma } from './prisma'
import { QUOTED_MESSAGE_SELECT, USER_PUBLIC_SELECT } from './prisma-selects'
import { signAllAvatars } from './avatar'
import { decorateThreadUnread, markThreadRead } from './thread-reads'
import {
  LATEST_THREAD_REPLY_INCLUDE,
  withLatestThreadReplies,
  type MessageThreadPreviewRelation,
} from './message-thread-preview'
import { mainTimelineWhere } from '../socket/conversation-message-create'
import {
  attachReferences,
  type HydratedReference,
} from '../../modules/project-chat/project-chat.references'

const MESSAGE_INCLUDE = {
  sender: { select: USER_PUBLIC_SELECT },
  quotedMessage: { select: QUOTED_MESSAGE_SELECT },
  parentMessage: {
    select: { id: true, content: true, sender: { select: USER_PUBLIC_SELECT } },
  },
  reactions: {
    include: { user: { select: USER_PUBLIC_SELECT } },
  },
  threadReplies: LATEST_THREAD_REPLY_INCLUDE,
} as const

export interface ConversationViewer {
  userId: string
  role: string
}

export interface MessagePageParams {
  cursor?: string
  cursorId?: string
  after?: string
  afterId?: string
  limit: number
}

interface DecorateOptions {
  withReferences: boolean
}

async function decorate<
  T extends { id: string; metadata: unknown; threadReplies: MessageThreadPreviewRelation[] },
>(
  messages: T[],
  viewer: ConversationViewer,
  opts: DecorateOptions,
): Promise<
  Array<
    T & {
      latestThreadReply: MessageThreadPreviewRelation | null
      references?: HydratedReference[]
    }
  >
> {
  const flattened = withLatestThreadReplies(messages)
  const signed = await signAllAvatars(flattened)
  return opts.withReferences ? attachReferences(viewer.userId, viewer.role, signed) : signed
}

function pageWhere(conversationId: string, page: MessagePageParams): Prisma.MessageWhereInput {
  const where: Prisma.MessageWhereInput = mainTimelineWhere(conversationId)
  if (page.cursor) {
    const cursorDate = new Date(page.cursor)
    where.OR = page.cursorId
      ? [{ sentAt: { lt: cursorDate } }, { sentAt: cursorDate, id: { lt: page.cursorId } }]
      : [{ sentAt: { lt: cursorDate } }]
  } else if (page.after) {
    const afterDate = new Date(page.after)
    where.OR = page.afterId
      ? [{ sentAt: { gt: afterDate } }, { sentAt: afterDate, id: { gt: page.afterId } }]
      : [{ sentAt: { gt: afterDate } }]
  }
  return where
}

export async function listConversationMessages(
  conversationId: string,
  viewer: ConversationViewer,
  page: MessagePageParams,
  opts: DecorateOptions,
) {
  const orderDir = page.after ? ('asc' as const) : ('desc' as const)
  const messages = await prisma.message.findMany({
    where: pageWhere(conversationId, page),
    include: MESSAGE_INCLUDE,
    orderBy: [{ sentAt: orderDir }, { id: orderDir }],
    take: page.limit + 1,
  })

  const hasMore = messages.length > page.limit
  if (hasMore) messages.pop()

  const ordered = page.after ? messages : messages.reverse()
  const decorated = await decorate(ordered, viewer, opts)
  const data = await decorateThreadUnread(viewer.userId, conversationId, decorated)
  return { data, hasMore }
}

export async function listThreadReplies(
  conversationId: string,
  parentMessageId: string,
  viewer: ConversationViewer,
  opts: DecorateOptions,
) {
  const parent = await prisma.message.findUnique({
    where: { id: parentMessageId },
    select: { conversationId: true, deletedAt: true },
  })
  if (!parent || parent.deletedAt || parent.conversationId !== conversationId) return null

  const replies = await prisma.message.findMany({
    where: { conversationId, parentMessageId, deletedAt: null },
    include: MESSAGE_INCLUDE,
    orderBy: [{ sentAt: 'asc' }, { id: 'asc' }],
  })
  const firstUnreadReplyId = await markThreadRead({
    viewerId: viewer.userId,
    conversationId,
    parentMessageId,
    replies,
  })
  return { data: await decorate(replies, viewer, opts), firstUnreadReplyId }
}

export async function listPinnedMessages(
  conversationId: string,
  viewer: ConversationViewer,
  opts: DecorateOptions,
) {
  const messages = await prisma.message.findMany({
    where: { conversationId, isPinned: true, deletedAt: null },
    include: MESSAGE_INCLUDE,
    orderBy: [{ pinnedAt: 'desc' }, { id: 'desc' }],
  })
  return decorate(messages, viewer, opts)
}

export async function searchConversationMessages(
  conversationId: string,
  query: string,
  limit = 20,
) {
  const messages = await prisma.message.findMany({
    where: {
      conversationId,
      deletedAt: null,
      parentMessageId: null,
      content: { contains: query, mode: 'insensitive' },
    },
    include: { sender: { select: USER_PUBLIC_SELECT } },
    orderBy: { sentAt: 'desc' },
    take: limit,
  })
  return signAllAvatars(messages)
}
