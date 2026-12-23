import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { ChatFileAttachmentInput } from '@agencyos/types'
import type { ChatMessage, ChatUser } from '@/shared/lib/chat-store'
import type { ChatMessageMetadata } from '@/shared/lib/chat-store-types'
import { safeLocalStateStorage } from '@/shared/lib/web-storage'

export interface OutboxItem {
  tempId: string
  clientMessageId?: string
  conversationId: string
  parentMessageId?: string
  alsoSendToMain?: boolean
  quotedMessageId?: string
  content: string
  mentions?: unknown
  references?: { type: 'file' | 'doc' | 'blocker' | 'task'; id: string }[]
  fileAttachments?: ChatFileAttachmentInput[]
  createdAt: string
}

export interface OutboxSendResult {
  ok: boolean
  error?: string
}

interface OutboxState {
  items: OutboxItem[]
  enqueue: (item: OutboxItem) => void
  dequeue: (tempId: string) => void
  getByConversation: (conversationId: string) => OutboxItem[]
}

const PERMANENT_SEND_ERRORS = new Set([
  'bad-references',
  'client-message-id-collision',
  'forbidden',
  'invalid-payload',
  'not-found',
  'not-supported',
  'parent-not-found',
  'quoted-not-found',
])

function outboxItemKey(item: OutboxItem): string {
  return item.clientMessageId ?? item.tempId
}

export const useChatOutbox = create<OutboxState>()(
  persist(
    (set, get) => ({
      items: [],
      enqueue: (item) =>
        set((s) => {
          const itemKey = outboxItemKey(item)
          const exists = s.items.some((queued) => outboxItemKey(queued) === itemKey)
          if (exists) return s
          return { items: [...s.items, item] }
        }),
      dequeue: (tempId) =>
        set((s) => {
          const target = s.items.find((item) => item.tempId === tempId)
          if (!target) return { items: s.items.filter((item) => item.tempId !== tempId) }
          const targetKey = outboxItemKey(target)
          return { items: s.items.filter((item) => outboxItemKey(item) !== targetKey) }
        }),
      getByConversation: (conversationId) =>
        get().items.filter((i) => i.conversationId === conversationId),
    }),
    {
      name: 'chat-outbox',
      storage: createJSONStorage(() => safeLocalStateStorage),
    },
  ),
)

export function outboxItemToSendPayload(item: OutboxItem) {
  return {
    conversationId: item.conversationId,
    content: item.content,
    parentMessageId: item.parentMessageId,
    alsoSendToMain: item.alsoSendToMain,
    quotedMessageId: item.quotedMessageId,
    mentions: item.mentions,
    references: item.references,
    fileAttachments: item.fileAttachments,
    clientMessageId: item.clientMessageId ?? item.tempId,
  }
}

export function outboxItemToMessage(item: OutboxItem, sender: ChatUser | null): ChatMessage {
  return {
    id: item.tempId,
    conversationId: item.conversationId,
    clientMessageId: item.clientMessageId ?? item.tempId,
    senderId: sender?.id ?? null,
    content: item.content,
    messageType: item.fileAttachments?.length ? 'FILE' : 'TEXT',
    sentAt: item.createdAt,
    parentMessageId: item.parentMessageId,
    alsoSendToMain: item.alsoSendToMain,
    quotedMessageId: item.quotedMessageId,
    metadata: {
      ...(item.fileAttachments?.length ? { files: item.fileAttachments } : {}),
      ...(item.mentions != null
        ? { mentions: item.mentions as ChatMessageMetadata['mentions'] }
        : {}),
      ...(item.references?.length ? { references: item.references } : {}),
      ...(item.parentMessageId ? { parentMessageId: item.parentMessageId } : {}),
      ...(item.alsoSendToMain ? { alsoSendToMain: true } : {}),
      clientMessageId: item.clientMessageId ?? item.tempId,
    },
    sender,
    reactions: [],
  }
}

export function shouldRetryOutboxSend(result: OutboxSendResult): boolean {
  if (result.ok) return false

  const error = result.error?.trim().toLowerCase()
  if (!error) return true
  const baseError = error.split(':', 1)[0] ?? error
  return !PERMANENT_SEND_ERRORS.has(baseError)
}
