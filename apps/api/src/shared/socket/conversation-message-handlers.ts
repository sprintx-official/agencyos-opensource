import type { Server } from 'socket.io'
import { chatJoinSchema, chatLeaveSchema, chatSendSchema } from '@agencyos/validation'
import { logger } from '../lib/logger'
import { checkConversationAccess } from '../lib/conversation-access'
import { type AuthSocket, rejectInvalid, room } from './conversation-message-shared'
import { registerConversationActionHandlers } from './conversation-message-action-handlers'
import {
  getLiveHuddleForConversation,
  type LiveHuddleInfo,
} from '../../modules/calls/calls.huddle-state'
import { registerConversationReadHandlers } from './conversation-read-handlers'
import {
  sendConversationMessage,
  type ChatSendPayload,
  type ChatSendResult,
} from './conversation-message-send'

export function registerConversationMessageHandlers(io: Server, socket: AuthSocket) {
  const userId = socket.userId!
  const role = socket.userRole!

  socket.on(
    'chat:join',
    async (
      data: { conversationId: string },
      callback?: (res: { ok: boolean; error?: string; liveHuddle?: LiveHuddleInfo | null }) => void,
    ) => {
      if (rejectInvalid(chatJoinSchema, data, callback)) return
      try {
        const access = await checkConversationAccess(userId, role, data.conversationId, 'read')
        if (!access.ok) {
          callback?.({ ok: false, error: access.reason })
          return
        }
        socket.join(room(data.conversationId))
        let liveHuddle: LiveHuddleInfo | null = null
        try {
          liveHuddle = await getLiveHuddleForConversation(data.conversationId)
        } catch (huddleErr) {
          logger.warn(
            { huddleErr, conversationId: data.conversationId },
            'chat:join live-huddle lookup failed',
          )
        }
        callback?.({ ok: true, liveHuddle })
      } catch (err) {
        logger.error({ err, conversationId: data.conversationId }, 'chat:join failed')
        callback?.({ ok: false, error: 'join-failed' })
      }
    },
  )

  socket.on('chat:leave', async (data: { conversationId: string }) => {
    if (rejectInvalid(chatLeaveSchema, data)) return
    socket.leave(room(data.conversationId))
  })

  socket.on(
    'chat:send',
    async (data: ChatSendPayload, callback?: (res: ChatSendResult) => void) => {
      if (rejectInvalid(chatSendSchema, data, callback)) return
      await sendConversationMessage(io, { userId, role }, data, callback)
    },
  )

  registerConversationReadHandlers(io, socket)
  registerConversationActionHandlers(io, socket)
}
