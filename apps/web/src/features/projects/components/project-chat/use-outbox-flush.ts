import { useEffect } from 'react'
import type { Socket } from 'socket.io-client'
import { useChatSocket, getChatSocket } from '@/shared/lib/chat-socket-singleton'
import {
  outboxItemToSendPayload,
  shouldRetryOutboxSend,
  useChatOutbox,
  type OutboxItem,
} from '@/features/projects/components/project-chat/chat-outbox'
import { useChatStore, type ChatMessage } from '@/shared/lib/chat-store'

type SendResult = { ok: boolean; message?: ChatMessage; error?: string }
type SendAck = { acked: true; res?: SendResult } | { acked: false }

const SEND_TIMEOUT_MS = 15000
const SEND_RETRY_DELAY_MS = 5000
const inFlight = new Set<string>()
let flushing = false
let retryTimer: ReturnType<typeof setTimeout> | null = null

function scheduleRetry(): void {
  if (retryTimer) return
  retryTimer = setTimeout(() => {
    retryTimer = null
    void flushOutbox()
  }, SEND_RETRY_DELAY_MS)
}

function sendOne(socket: Socket, item: OutboxItem): Promise<SendAck> {
  return new Promise((resolve) => {
    socket
      .timeout(SEND_TIMEOUT_MS)
      .emit('chat:send', outboxItemToSendPayload(item), (err: unknown, res: SendResult) => {
        if (err) resolve({ acked: false })
        else resolve({ acked: true, res })
      })
  })
}

export async function flushOutbox(): Promise<void> {
  if (flushing || !getChatSocket()?.connected) return
  if (retryTimer) {
    clearTimeout(retryTimer)
    retryTimer = null
  }
  flushing = true
  try {
    while (true) {
      const socket = getChatSocket()
      if (!socket?.connected) break
      const pending = useChatOutbox.getState().items.filter((i) => !inFlight.has(i.tempId))
      if (pending.length === 0) break

      for (const item of pending) {
        if (!getChatSocket()?.connected) break
        inFlight.add(item.tempId)
        const ack = await sendOne(socket, item)
        inFlight.delete(item.tempId)

        if (!ack.acked) {
          scheduleRetry()
          return
        }

        const store = useChatStore.getState()
        if (!ack.res) {
          scheduleRetry()
          return
        }

        if (ack.res.ok && ack.res.message) {
          store.confirmMessage(item.tempId, ack.res.message, item.parentMessageId)
          useChatOutbox.getState().dequeue(item.tempId)
        } else if (!ack.res.ok && shouldRetryOutboxSend(ack.res)) {
          scheduleRetry()
          return
        } else {
          if (ack.res.ok) {
            console.warn('[outbox] chat:send acked ok without a message; failing item', item.tempId)
          }
          store.failMessage(item.tempId, item.parentMessageId)
          useChatOutbox.getState().dequeue(item.tempId)
        }
      }
    }
  } finally {
    flushing = false
  }
}

export function useOutboxFlush(): void {
  const { status } = useChatSocket()
  useEffect(() => {
    if (status === 'connected') void flushOutbox()
  }, [status])
}
