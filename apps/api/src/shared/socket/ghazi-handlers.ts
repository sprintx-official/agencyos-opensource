import type { Server } from 'socket.io'
import { logger } from '../lib/logger'
import { prisma } from '../lib/prisma'
import { canAccessChannelOrProjectChat } from '../access/channel-project-chat-access'
import type { AuthSocket } from './conversation-message-shared'
import { triggerGhaziFactCheck } from '../../modules/project-assistant/ghazi.trigger'

export function registerGhaziHandlers(io: Server, socket: AuthSocket) {
  const role = socket.userRole!

  if (role === 'CLIENT') return

  socket.on('ghazi:ask', async (data: { conversationId?: string; targetMessageId?: string }) => {
    try {
      const userId = socket.userId
      if (
        !userId ||
        typeof data?.conversationId !== 'string' ||
        typeof data?.targetMessageId !== 'string'
      ) {
        return
      }
      const conversation = await prisma.conversation.findUnique({
        where: { id: data.conversationId },
        select: { id: true, type: true, projectId: true },
      })
      if (!conversation) return
      if (!(await canAccessChannelOrProjectChat(userId, role, conversation))) return

      await triggerGhaziFactCheck({
        io,
        userId,
        conversation,
        targetMessageId: data.targetMessageId,
      })
    } catch (err) {
      logger.error({ err }, 'ghazi:ask failed')
    }
  })
}
