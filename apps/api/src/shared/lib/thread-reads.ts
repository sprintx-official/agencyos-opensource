import { prisma } from './prisma'
import { signAllAvatars } from './avatar'
import { mainTimelineWhere } from '../socket/conversation-message-create'
import { MESSAGE_INCLUDE } from '../socket/conversation-message-shared'
import {
  type MessageThreadPreviewRelation,
  withLatestThreadReplies,
} from './message-thread-preview'

const EPOCH = new Date(0)

export interface UnreadThreadSummary {
  parentMessageId: string
  firstUnreadReplyId: string
  unreadReplyCount: number
  firstUnreadAt: string
}

interface UnreadThreadInput {
  viewerId: string
  fallbackReadAt: Date | null
  parents: Array<{ id: string; threadReadAt: Date | null }>
  replies: Array<{
    id: string
    parentMessageId: string | null
    senderId: string | null
    createdAt: Date
  }>
}

export function summarizeUnreadThreads(input: UnreadThreadInput): {
  replyCount: number
  threadCount: number
  threads: UnreadThreadSummary[]
} {
  const cursorByParent = new Map(
    input.parents.map((parent) => [
      parent.id,
      parent.threadReadAt ?? input.fallbackReadAt ?? EPOCH,
    ]),
  )
  const grouped = new Map<string, UnreadThreadSummary>()

  for (const reply of input.replies) {
    if (!reply.parentMessageId || reply.senderId === input.viewerId) continue
    const cursor = cursorByParent.get(reply.parentMessageId)
    if (!cursor || reply.createdAt <= cursor) continue
    const existing = grouped.get(reply.parentMessageId)
    if (existing) {
      existing.unreadReplyCount += 1
      continue
    }
    grouped.set(reply.parentMessageId, {
      parentMessageId: reply.parentMessageId,
      firstUnreadReplyId: reply.id,
      unreadReplyCount: 1,
      firstUnreadAt: reply.createdAt.toISOString(),
    })
  }

  const threads = [...grouped.values()].sort((a, b) =>
    a.firstUnreadAt.localeCompare(b.firstUnreadAt),
  )
  return {
    replyCount: threads.reduce((total, thread) => total + thread.unreadReplyCount, 0),
    threadCount: threads.length,
    threads,
  }
}

interface UnreadThreadClient {
  conversationRead: {
    findUnique: (input: unknown) => Promise<{ lastReadAt: Date } | null>
  }
  message: {
    findMany: (input: unknown) => Promise<unknown[]>
  }
}

export async function listUnreadThreads(
  viewerId: string,
  conversationId: string,
  client: UnreadThreadClient = prisma as unknown as UnreadThreadClient,
) {
  const conversationRead = await client.conversationRead.findUnique({
    where: { userId_conversationId: { userId: viewerId, conversationId } },
    select: { lastReadAt: true },
  })
  const fallbackReadAt = conversationRead?.lastReadAt ?? null
  const rows = (await client.message.findMany({
    where: {
      conversationId,
      parentMessageId: null,
      deletedAt: null,
      threadReplyCount: { gt: 0 },
    },
    select: {
      id: true,
      lastThreadReplyAt: true,
      threadReads: {
        where: { userId: viewerId },
        select: { lastReadAt: true },
        take: 1,
      },
    },
  })) as Array<{
    id: string
    lastThreadReplyAt: Date | null
    threadReads: Array<{ lastReadAt: Date }>
  }>

  const parents = rows
    .map((row) => ({
      id: row.id,
      lastThreadReplyAt: row.lastThreadReplyAt,
      threadReadAt: row.threadReads[0]?.lastReadAt ?? null,
    }))
    .filter((row) => {
      const cursor = row.threadReadAt ?? fallbackReadAt ?? EPOCH
      return row.lastThreadReplyAt !== null && row.lastThreadReplyAt > cursor
    })

  if (parents.length === 0) return { replyCount: 0, threadCount: 0, threads: [] }
  const minReadAt = parents.reduce(
    (earliest, parent) => {
      const cursor = parent.threadReadAt ?? fallbackReadAt ?? EPOCH
      return cursor < earliest ? cursor : earliest
    },
    parents[0].threadReadAt ?? fallbackReadAt ?? EPOCH,
  )
  const replies = (await client.message.findMany({
    where: {
      parentMessageId: { in: parents.map((parent) => parent.id) },
      deletedAt: null,
      senderId: { not: viewerId },
      createdAt: { gt: minReadAt },
    },
    select: { id: true, parentMessageId: true, senderId: true, createdAt: true },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  })) as UnreadThreadInput['replies']

  return summarizeUnreadThreads({ viewerId, fallbackReadAt, parents, replies })
}

interface MessageContextClient {
  message: {
    findFirst: (input: unknown) => Promise<Record<string, unknown> | null>
    findMany: (input: unknown) => Promise<Record<string, unknown>[]>
  }
}

export async function getMessageContext(
  conversationId: string,
  parentMessageId: string,
  client: MessageContextClient = prisma as unknown as MessageContextClient,
  transform: (messages: Record<string, unknown>[]) => Promise<Record<string, unknown>[]> = async (
    messages,
  ) => {
    const flattened = withLatestThreadReplies(
      messages as Array<
        Record<string, unknown> & { threadReplies: MessageThreadPreviewRelation[] }
      >,
    )
    return (await signAllAvatars(flattened)) as Record<string, unknown>[]
  },
) {
  const parent = await client.message.findFirst({
    where: {
      id: parentMessageId,
      conversationId,
      parentMessageId: null,
      deletedAt: null,
    },
    include: MESSAGE_INCLUDE,
  })
  if (!parent) return null

  const sentAt = parent.sentAt as Date
  const before = await client.message.findMany({
    where: {
      ...mainTimelineWhere(conversationId),
      OR: [{ sentAt: { lt: sentAt } }, { sentAt, id: { lt: parentMessageId } }],
    },
    include: MESSAGE_INCLUDE,
    orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
    take: 20,
  })
  const after = await client.message.findMany({
    where: {
      ...mainTimelineWhere(conversationId),
      OR: [{ sentAt: { gt: sentAt } }, { sentAt, id: { gt: parentMessageId } }],
    },
    include: MESSAGE_INCLUDE,
    orderBy: [{ sentAt: 'asc' }, { id: 'asc' }],
    take: 20,
  })
  const orderedBefore = before.reverse()
  const transformed = await transform([...orderedBefore, parent, ...after])

  return {
    before: transformed.slice(0, orderedBefore.length),
    parent: transformed[orderedBefore.length],
    after: transformed.slice(orderedBefore.length + 1),
  }
}

interface AdvanceThreadReadInput {
  viewerId: string
  conversationId: string
  parentMessageId: string
  throughMessageId: string
}

interface ThreadReadClient {
  message: {
    findFirst: (input: unknown) => Promise<{ createdAt: Date } | null>
  }
  threadRead: {
    findUnique: (input: unknown) => Promise<{ lastReadAt: Date } | null>
    upsert: (input: unknown) => Promise<unknown>
  }
}

export async function advanceThreadRead(
  input: AdvanceThreadReadInput,
  client: ThreadReadClient = prisma as unknown as ThreadReadClient,
): Promise<boolean> {
  const reply = await client.message.findFirst({
    where: {
      id: input.throughMessageId,
      conversationId: input.conversationId,
      parentMessageId: input.parentMessageId,
      deletedAt: null,
    },
    select: { createdAt: true },
  })
  if (!reply) return false

  const existing = await client.threadRead.findUnique({
    where: {
      userId_parentMessageId: {
        userId: input.viewerId,
        parentMessageId: input.parentMessageId,
      },
    },
    select: { lastReadAt: true },
  })
  if (existing && existing.lastReadAt >= reply.createdAt) return true

  await client.threadRead.upsert({
    where: {
      userId_parentMessageId: {
        userId: input.viewerId,
        parentMessageId: input.parentMessageId,
      },
    },
    create: {
      userId: input.viewerId,
      parentMessageId: input.parentMessageId,
      lastReadAt: reply.createdAt,
    },
    update: { lastReadAt: reply.createdAt },
  })
  return true
}

async function getConversationLastRead(
  userId: string,
  conversationId: string,
): Promise<Date | null> {
  const row = await prisma.conversationRead.findUnique({
    where: { userId_conversationId: { userId, conversationId } },
    select: { lastReadAt: true },
  })
  return row?.lastReadAt ?? null
}

export async function decorateThreadUnread<
  T extends { id: string; threadReplyCount?: number | null },
>(
  viewerId: string,
  conversationId: string,
  messages: T[],
): Promise<(T & { threadUnreadCount: number })[]> {
  const parentIds = messages.filter((m) => (m.threadReplyCount ?? 0) > 0).map((m) => m.id)
  if (parentIds.length === 0) {
    return messages.map((m) => ({ ...m, threadUnreadCount: 0 }))
  }

  const convLastRead = await getConversationLastRead(viewerId, conversationId)
  const threadReads = await prisma.threadRead.findMany({
    where: { userId: viewerId, parentMessageId: { in: parentIds } },
    select: { parentMessageId: true, lastReadAt: true },
  })

  const readMap = new Map<string, Date>(
    threadReads.map((r: { parentMessageId: string; lastReadAt: Date }) => [
      r.parentMessageId,
      r.lastReadAt,
    ]),
  )

  const fallback = convLastRead ?? EPOCH
  let minSince = readMap.size < parentIds.length ? fallback : null
  for (const lastReadAt of readMap.values()) {
    if (minSince === null || lastReadAt < minSince) minSince = lastReadAt
  }

  const replies = await prisma.message.findMany({
    where: {
      parentMessageId: { in: parentIds },
      deletedAt: null,
      senderId: { not: viewerId },
      createdAt: { gt: minSince ?? EPOCH },
    },
    select: { parentMessageId: true, createdAt: true },
  })

  const counts = new Map<string, number>()
  for (const r of replies as { parentMessageId: string | null; createdAt: Date }[]) {
    if (!r.parentMessageId) continue
    const since = readMap.get(r.parentMessageId) ?? convLastRead ?? EPOCH
    if (r.createdAt > since) {
      counts.set(r.parentMessageId, (counts.get(r.parentMessageId) ?? 0) + 1)
    }
  }

  return messages.map((m) => ({ ...m, threadUnreadCount: counts.get(m.id) ?? 0 }))
}

export async function markThreadRead(params: {
  viewerId: string
  conversationId: string
  parentMessageId: string
  replies: { id: string; createdAt: Date; senderId: string | null }[]
}): Promise<string | null> {
  const { viewerId, conversationId, parentMessageId, replies } = params

  const existing = await prisma.threadRead.findUnique({
    where: { userId_parentMessageId: { userId: viewerId, parentMessageId } },
    select: { lastReadAt: true },
  })
  const since =
    existing?.lastReadAt ?? (await getConversationLastRead(viewerId, conversationId)) ?? EPOCH
  const firstUnreadReplyId =
    replies.find((r) => r.senderId !== viewerId && r.createdAt > since)?.id ?? null

  const latestReply = replies[replies.length - 1]
  if (latestReply) {
    await advanceThreadRead({
      viewerId,
      conversationId,
      parentMessageId,
      throughMessageId: latestReply.id,
    })
  }

  return firstUnreadReplyId
}
