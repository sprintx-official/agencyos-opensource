import type { Server } from 'socket.io'
import { chatReadSchema, chatTypingSchema } from '@agencyos/validation'
import { checkConversationAccess } from '../lib/conversation-access'
import { logger } from '../lib/logger'
import { prisma } from '../lib/prisma'
import { advanceCursor, emitCursor } from '../../modules/chat-cursors/chat-cursors.service'
import { type AuthSocket, rejectInvalid, room } from './conversation-message-shared'

export function registerConversationReadHandlers(io: Server, socket: AuthSocket) {
  const userId = socket.userId!
  const role = socket.userRole!

  socket.on(
    'chat:read',
    async (data: { conversationId: string; messageIds?: string[]; readSeq?: number }) => {
      if (rejectInvalid(chatReadSchema, data)) return
      try {
        const access = await checkConversationAccess(userId, role, data.conversationId, 'read')
        if (!access.ok) return
        let readSeq = data.readSeq ?? 0
        if (data.messageIds?.length) {
          const top = await prisma.message.aggregate({
            where: {
              id: { in: data.messageIds },
              conversationId: data.conversationId,
              deletedAt: null,
            },
            _max: { serverSeq: true },
          })
          readSeq = Math.max(readSeq, Number(top._max.serverSeq ?? 0n))
        }
        const cursor = await advanceCursor({
          userId,
          conversationId: data.conversationId,
          readSeq,
        })
        if (cursor) emitCursor(io, data.conversationId, cursor)
      } catch (err) {
        logger.error({ err }, 'chat:read failed')
      }
    },
  )

  socket.on('chat:typing', async (data: { conversationId: string }) => {
    if (rejectInvalid(chatTypingSchema, data)) return
    try {
      const access = await checkConversationAccess(userId, role, data.conversationId, 'read')
      if (!access.ok) return
      socket
        .to(room(data.conversationId))
        .emit('chat:typing', { userId, conversationId: data.conversationId })
    } catch (err) {
      logger.error({ err }, 'chat:typing failed')
    }
  })
}
