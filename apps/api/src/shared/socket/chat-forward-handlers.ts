import type { Server, Socket } from 'socket.io'
import { forwardMessageSchema } from '@agencyos/validation'
import { logger } from '../lib/logger'
import { signAllAvatars } from '../lib/avatar'
import { createForwards } from '../../modules/forward-message/forward-message.service'
import { dispatchForMessage } from './conversation-notifications'
import { broadcastConversationUpdated } from './conversation-broadcast'
import { toSeqNumber } from './conversation-message-create'

interface AuthSocket extends Socket {
  userId?: string
  userRole?: string
}

const EMPTY_MENTIONS = { userIds: [], everyone: false, here: false }

export function registerForwardHandlers(io: Server, socket: AuthSocket) {
  const userId = socket.userId!
  const role = socket.userRole!
  if (role === 'CLIENT') return

  socket.on(
    'chat:forward',
    async (
      data: unknown,
      callback?: (res: { ok: boolean; count?: number; error?: string }) => void,
    ) => {
      try {
        const parsed = forwardMessageSchema.safeParse(data)
        if (!parsed.success) {
          callback?.({ ok: false, error: 'invalid-payload' })
          return
        }

        const result = await createForwards({
          userId,
          role,
          sourceMessageId: parsed.data.sourceMessageId,
          targetConversationIds: parsed.data.targetConversationIds,
        })

        if (!result.ok) {
          callback?.({ ok: false, error: result.error })
          return
        }

        if (result.results.length === 0) {
          callback?.({ ok: false, error: 'no-destinations-available' })
          return
        }

        for (const created of result.results) {
          const signed = await signAllAvatars(created.message)
          const payload = {
            ...signed,
            references: [],
            serverSeq: toSeqNumber(created.message.serverSeq),
            updatedSeq: toSeqNumber(created.message.updatedSeq),
          }

          io.to(`conversation:${created.conversationId}`).emit('chat:message', payload)

          broadcastConversationUpdated(
            io,
            {
              id: created.conversationId,
              type: created.conversationType,
              projectId: created.projectId,
              accountId: created.accountId,
              deletedAt: null,
            },
            created.message.sentAt,
          )

          void dispatchForMessage({
            io,
            conversation: {
              id: created.conversationId,
              type: created.conversationType,
              projectId: created.projectId,
              accountId: created.accountId,
              deletedAt: null,
            },
            message: {
              id: created.message.id,
              conversationId: created.conversationId,
              parentMessageId: created.message.parentMessageId,
              projectId: created.projectId,
              metadata: created.message.metadata,
            },
            mentionsNorm: EMPTY_MENTIONS,
            senderId: userId,
            content: created.message.content,
          })
        }

        callback?.({ ok: true, count: result.results.length })
      } catch (err) {
        logger.error({ err }, 'chat:forward failed')
        callback?.({ ok: false, error: 'forward-failed' })
      }
    },
  )
}
