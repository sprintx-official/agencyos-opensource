import type { Prisma } from '@prisma/client'
import { mainTimelineWhere } from '../../shared/socket/conversation-message-create'
import { MESSAGE_INCLUDE } from '../../shared/socket/conversation-message-shared'
import type { DeltaMessage } from './delta.service'

interface BootstrapClient {
  message: {
    findMany(args: Prisma.MessageFindManyArgs): Promise<unknown[]>
  }
  conversation: {
    findUnique(args: Prisma.ConversationFindUniqueArgs): Promise<{ msgSeq: bigint } | null>
  }
}

interface BootstrapPage {
  rows: DeltaMessage[]
  cursor: number
}

export async function getBootstrap(
  prisma: BootstrapClient,
  conversationId: string,
  limit: number,
): Promise<BootstrapPage> {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { msgSeq: true },
  })
  const rows = await prisma.message.findMany({
    where: mainTimelineWhere(conversationId),
    orderBy: [{ sentAt: 'desc' }, { id: 'desc' }],
    take: limit,
    include: MESSAGE_INCLUDE,
  })

  return {
    rows: (rows as DeltaMessage[]).reverse(),
    cursor: Number(conversation?.msgSeq ?? 0n),
  }
}
