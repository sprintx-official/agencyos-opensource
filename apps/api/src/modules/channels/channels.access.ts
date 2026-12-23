import { prisma } from '../../shared/lib/prisma'

type ChannelAccessError = Error & { status: number }

function channelAccessError(status: number, message: string): ChannelAccessError {
  const error = new Error(message) as ChannelAccessError
  error.status = status
  return error
}

export async function assertChannelOwner(userId: string, conversationId: string): Promise<void> {
  const channel = await prisma.conversation.findFirst({
    where: { id: conversationId, type: 'CHANNEL', deletedAt: null },
    select: { id: true, createdById: true },
  })
  if (!channel) throw channelAccessError(404, 'Channel not found')
  if (channel.createdById !== userId) {
    throw channelAccessError(403, 'Channel owner only')
  }
}
