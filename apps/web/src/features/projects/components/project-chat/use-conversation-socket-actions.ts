import { useCallback } from 'react'
import type { Socket } from 'socket.io-client'
import type { ChatFileAttachmentInput } from '@agencyos/types'
import type { ChatMessage } from '@/shared/lib/chat-store'

export interface SendInput {
  content: string
  parentMessageId?: string
  alsoSendToMain?: boolean
  quotedMessageId?: string
  mentions?: unknown
  fileAttachments?: ChatFileAttachmentInput[]
  references?: { type: 'file' | 'doc' | 'blocker' | 'task'; id: string }[]
  clientMessageId?: string
}
export interface EditMentions {
  userIds: string[]
  everyone: boolean
  here: boolean
}

export type SendResult = { ok: boolean; message?: ChatMessage; error?: string }
export type SimpleResult = { ok: boolean; error?: string }

function createClientMessageId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `web-${crypto.randomUUID()}`
  }
  return `web-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function useConversationSocketActions(
  socket: Socket | null | undefined,
  conversationId: string | undefined,
) {
  const sendMessage = useCallback(
    (data: SendInput): Promise<SendResult> =>
      new Promise((resolve) => {
        if (!socket?.connected || !conversationId) {
          resolve({ ok: false, error: 'Not connected' })
          return
        }
        socket.emit(
          'chat:send',
          {
            conversationId,
            ...data,
            clientMessageId: data.clientMessageId ?? createClientMessageId(),
          },
          (res: SendResult) => resolve(res),
        )
      }),
    [socket, conversationId],
  )
  const askGhazi = useCallback(
    (targetMessageId: string) => {
      if (!socket?.connected || !conversationId) return
      socket.emit('ghazi:ask', { conversationId, targetMessageId })
    },
    [socket, conversationId],
  )
  const editMessage = useCallback(
    (messageId: string, content: string, mentions: EditMentions): Promise<SimpleResult> =>
      new Promise((resolve) => {
        if (!socket?.connected || !conversationId)
          return resolve({ ok: false, error: 'Not connected' })
        socket.emit(
          'chat:edit',
          { conversationId, messageId, content, mentions },
          (res: SimpleResult) => resolve(res),
        )
      }),
    [socket, conversationId],
  )
  const deleteMessage = useCallback(
    (messageId: string): Promise<SimpleResult> =>
      new Promise((resolve) => {
        if (!socket?.connected || !conversationId)
          return resolve({ ok: false, error: 'Not connected' })
        socket.emit('chat:delete', { conversationId, messageId }, (res: SimpleResult) =>
          resolve(res),
        )
      }),
    [socket, conversationId],
  )
  const toggleReaction = useCallback(
    (messageId: string, emoji: string, react?: boolean): Promise<SimpleResult> =>
      new Promise((resolve) => {
        if (!socket?.connected || !conversationId)
          return resolve({ ok: false, error: 'Not connected' })
        socket.emit(
          'chat:react',
          { conversationId, messageId, emoji, react },
          (res: SimpleResult) => resolve(res),
        )
      }),
    [socket, conversationId],
  )
  const pinMessage = useCallback(
    (messageId: string, pin: boolean): Promise<SimpleResult> =>
      new Promise((resolve) => {
        if (!socket?.connected || !conversationId)
          return resolve({ ok: false, error: 'Not connected' })
        socket.emit('chat:pin', { conversationId, messageId, pin }, (res: SimpleResult) =>
          resolve(res),
        )
      }),
    [socket, conversationId],
  )
  const markRead = useCallback(
    (messageIds: string[], readSeq?: number) => {
      if (!socket?.connected || !conversationId || messageIds.length === 0) return
      socket.emit('chat:read', { conversationId, messageIds, readSeq })
    },
    [socket, conversationId],
  )
  const markThreadRead = useCallback(
    (parentMessageId: string, throughMessageId: string): Promise<boolean> =>
      new Promise((resolve) => {
        if (!socket?.connected || !conversationId) {
          resolve(false)
          return
        }
        socket.emit(
          'chat:thread:read',
          { conversationId, parentMessageId, throughMessageId },
          (res: SimpleResult) => resolve(res?.ok === true),
        )
      }),
    [socket, conversationId],
  )
  const sendTyping = useCallback(() => {
    if (!socket?.connected || !conversationId) return
    socket.emit('chat:typing', { conversationId })
  }, [socket, conversationId])

  return {
    sendMessage,
    askGhazi,
    editMessage,
    deleteMessage,
    toggleReaction,
    pinMessage,
    markRead,
    markThreadRead,
    sendTyping,
  }
}
