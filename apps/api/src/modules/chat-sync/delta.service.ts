import type { PrismaClient, Prisma } from '@prisma/client'
import { MESSAGE_INCLUDE } from '../../shared/socket/conversation-message-shared'

export type DeltaMessage = Prisma.MessageGetPayload<{ include: typeof MESSAGE_INCLUDE }>

interface DeltaPage {
  rows: DeltaMessage[]
  hasMore: boolean
}

// Pass prismaHard: the default client filters soft-deletes, which would drop delete tombstones from the feed.
export async function getDelta(
  prisma: Pick<PrismaClient, 'message'>,
  conversationId: string,
  afterSeq: bigint,
  limit: number,
): Promise<DeltaPage> {
  const rows = await prisma.message.findMany({
    where: { conversationId, updatedSeq: { gt: afterSeq } },
    orderBy: { updatedSeq: 'asc' },
    take: limit + 1,
    include: MESSAGE_INCLUDE,
  })
  const hasMore = rows.length > limit
  const page = hasMore ? rows.slice(0, limit) : rows
  const scrubbed = page.map((row) => (row.deletedAt ? { ...row, content: '', metadata: {} } : row))
  return { rows: scrubbed, hasMore }
}

export function referencingMessages(
  prisma: Pick<PrismaClient, 'message'>,
  conversationId: string,
  ids: string[],
): Promise<{ id: string; metadata: Prisma.JsonValue }[]> {
  return prisma.message.findMany({
    where: { conversationId, id: { in: ids }, deletedAt: null },
    select: { id: true, metadata: true },
  })
}
