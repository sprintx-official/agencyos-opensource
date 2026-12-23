import type { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'

export interface ThreadParentStats {
  threadReplyCount: number
  lastThreadReplyAt: Date | null
}

export function parentStatsFromReplies(replies: { sentAt: Date }[]): ThreadParentStats {
  let lastThreadReplyAt: Date | null = null
  for (const reply of replies) {
    if (!lastThreadReplyAt || reply.sentAt > lastThreadReplyAt) {
      lastThreadReplyAt = reply.sentAt
    }
  }

  return {
    threadReplyCount: replies.length,
    lastThreadReplyAt,
  }
}

type ThreadStatsClient = Pick<Prisma.TransactionClient, 'message'>

export async function repairThreadParentStats(
  parentMessageId: string,
  client: ThreadStatsClient = prisma,
): Promise<void> {
  const replies = await client.message.findMany({
    where: { parentMessageId, deletedAt: null },
    select: { sentAt: true },
  })
  const stats = parentStatsFromReplies(replies)

  await client.message.update({
    where: { id: parentMessageId },
    data: stats,
  })
}
