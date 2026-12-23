import type { Prisma } from '@prisma/client'
import { USER_PUBLIC_SELECT } from './prisma-selects'

export const LATEST_THREAD_REPLY_INCLUDE = {
  where: { deletedAt: null },
  orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
  take: 1,
  select: {
    sentAt: true,
    sender: { select: USER_PUBLIC_SELECT },
  },
} satisfies Prisma.Message$threadRepliesArgs

export interface MessageThreadPreviewRelation {
  sentAt: Date
  sender: unknown
}

export function withLatestThreadReply<T extends { threadReplies: MessageThreadPreviewRelation[] }>(
  message: T,
): T & { latestThreadReply: MessageThreadPreviewRelation | null } {
  const { threadReplies, ...rest } = message
  return {
    ...rest,
    latestThreadReply: threadReplies[0] ?? null,
  } as T & { latestThreadReply: MessageThreadPreviewRelation | null }
}

export function withLatestThreadReplies<
  T extends { threadReplies: MessageThreadPreviewRelation[] },
>(messages: T[]): Array<T & { latestThreadReply: MessageThreadPreviewRelation | null }> {
  return messages.map((message) => withLatestThreadReply(message))
}
