import { useCallback } from 'react'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import {
  useChatStore,
  type ChatMessage,
  type ChatReaction,
  type ChatUser,
} from '@/shared/lib/chat-store'
import {
  useChatOutbox,
  outboxItemToMessage,
  type OutboxItem,
} from '@/features/projects/components/project-chat/chat-outbox'
import { flushOutbox } from '@/features/projects/components/project-chat/use-outbox-flush'
import type { useConversationSocket } from '@/features/projects/components/project-chat/use-conversation-socket'
import type { MentionPayload } from './editor/serialize'

type SocketApi = ReturnType<typeof useConversationSocket>
type SendFn = SocketApi['sendMessage']
type SendData = Parameters<SendFn>[0]

interface MessageSnapshot {
  message: ChatMessage
}

interface LocalReactionPatch {
  previousReactions: ChatReaction[]
  react: boolean
}

function findMessageSnapshot(messageId: string): MessageSnapshot | null {
  const state = useChatStore.getState()
  const root = state.messages.find((message) => message.id === messageId)
  if (root) return { message: root }

  for (const messages of Object.values(state.threadMessages)) {
    const message = messages.find((candidate) => candidate.id === messageId)
    if (message) return { message }
  }
  return null
}

export function applyLocalEditedMessage(
  messageId: string,
  content: string,
  mentions: MentionPayload,
  editedAt = new Date().toISOString(),
): ChatMessage | null {
  const snapshot = findMessageSnapshot(messageId)
  if (!snapshot) return null
  const metadata = { ...(snapshot.message.metadata ?? {}) }
  delete metadata.mentions
  if (mentions.userIds.length > 0 || mentions.everyone || mentions.here) {
    metadata.mentions = mentions
  }
  useChatStore.getState().updateMessage({
    ...snapshot.message,
    content,
    metadata,
    isEdited: true,
    editedAt,
  })
  return snapshot.message
}

function authUserToChatUser(
  user: ReturnType<typeof useAuthStore.getState>['user'],
): ChatUser | null {
  if (!user) return null
  return {
    id: user.id,
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    avatarUrl: user.avatarUrl ?? null,
    role: user.role ?? null,
    email: user.email ?? null,
  }
}

function localReaction(messageId: string, emoji: string, user: ChatUser): ChatReaction {
  return {
    id: `local-${messageId}-${user.id}-${emoji}`,
    messageId,
    userId: user.id,
    emoji,
    user,
  }
}

export function applyLocalReactionToggle(
  messageId: string,
  emoji: string,
  user: ChatUser | null,
): LocalReactionPatch | null {
  if (!user) return null
  const snapshot = findMessageSnapshot(messageId)
  if (!snapshot) return null

  const reactions = snapshot.message.reactions
  const existing = reactions.find(
    (reaction) => reaction.userId === user.id && reaction.emoji === emoji,
  )
  const next = existing
    ? reactions.filter((reaction) => reaction.id !== existing.id)
    : [...reactions, localReaction(messageId, emoji, user)]

  useChatStore.getState().updateReactions(messageId, next)
  return { previousReactions: reactions, react: !existing }
}

export function applyLocalPinnedState(messageId: string, pinned: boolean): boolean | null {
  const snapshot = findMessageSnapshot(messageId)
  if (!snapshot) return null
  useChatStore.getState().setMessagePinned(messageId, pinned)
  return !!snapshot.message.isPinned
}

interface UseChatHandlersInput {
  conversationId: string | undefined
  editMessage: SocketApi['editMessage']
  pinMessage: SocketApi['pinMessage']
  toggleReaction: SocketApi['toggleReaction']
  scrollToBottom: () => void
}

export function buildOutboxItem(input: {
  conversationId: string
  tempId: string
  createdAt: string
  data: SendData
}): OutboxItem {
  return {
    tempId: input.tempId,
    clientMessageId: input.tempId,
    conversationId: input.conversationId,
    parentMessageId: input.data.parentMessageId,
    alsoSendToMain: input.data.alsoSendToMain,
    quotedMessageId: input.data.quotedMessageId,
    content: input.data.content,
    mentions: input.data.mentions,
    references: input.data.references,
    fileAttachments: input.data.fileAttachments,
    createdAt: input.createdAt,
  }
}

export function useChatHandlers({
  conversationId,
  editMessage,
  pinMessage,
  toggleReaction,
  scrollToBottom,
}: UseChatHandlersInput) {
  const handleSend = useCallback(
    async (data: SendData) => {
      if (!conversationId) return { ok: false, error: 'No conversation' }
      const user = useAuthStore.getState().user
      const tempId = `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`
      const parentId = data.parentMessageId

      const item = buildOutboxItem({
        conversationId,
        tempId,
        createdAt: new Date().toISOString(),
        data,
      })

      const sender = user
        ? { id: user.id, firstName: user.firstName, lastName: user.lastName }
        : null
      useChatStore.getState().addPendingMessage(outboxItemToMessage(item, sender), tempId, parentId)
      useChatOutbox.getState().enqueue(item)
      requestAnimationFrame(() => scrollToBottom())

      void flushOutbox()
      return { ok: true }
    },
    [conversationId, scrollToBottom],
  )

  const handleEdit = useCallback(
    async (messageId: string, content: string, mentions: MentionPayload) => {
      const previous = applyLocalEditedMessage(messageId, content, mentions)
      const result = await editMessage(messageId, content, mentions)
      if (!result.ok) {
        if (previous) useChatStore.getState().updateMessage(previous)
        toast.error(result.error || 'Failed to edit message')
      }
    },
    [editMessage],
  )

  const handlePin = useCallback(
    async (messageId: string, pin: boolean) => {
      const previousPinned = applyLocalPinnedState(messageId, pin)
      const result = await pinMessage(messageId, pin)
      if (!result.ok) {
        if (previousPinned != null) {
          useChatStore.getState().setMessagePinned(messageId, previousPinned)
        }
        toast.error(result.error || 'Failed to pin message')
      }
    },
    [pinMessage],
  )

  const handleToggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      const user = authUserToChatUser(useAuthStore.getState().user)
      const localPatch = applyLocalReactionToggle(messageId, emoji, user)
      const result = await toggleReaction(messageId, emoji, localPatch?.react)
      if (!result.ok) {
        if (localPatch) {
          useChatStore.getState().updateReactions(messageId, localPatch.previousReactions)
        }
        toast.error(result.error || 'Failed to toggle reaction')
      }
    },
    [toggleReaction],
  )

  const handleRetry = useCallback(
    async (tempId: string, parentId?: string) => {
      const stillQueued = useChatOutbox.getState().items.some((i) => i.tempId === tempId)
      useChatStore.getState().clearMessageError(tempId, parentId)
      if (!stillQueued) {
        const msg = parentId
          ? useChatStore.getState().threadMessages[parentId]?.find((m) => m.id === tempId)
          : useChatStore.getState().messages.find((m) => m.id === tempId)
        if (!msg) return
        const meta = msg.metadata || {}
        useChatOutbox.getState().enqueue({
          tempId,
          clientMessageId: (meta.clientMessageId as string | undefined) ?? tempId,
          conversationId: msg.conversationId || conversationId || '',
          parentMessageId: parentId,
          alsoSendToMain: msg.alsoSendToMain || meta.alsoSendToMain === true ? true : undefined,
          quotedMessageId: msg.quotedMessageId ?? undefined,
          content: msg.content,
          mentions: (meta.mentions as OutboxItem['mentions']) ?? undefined,
          references: (meta.references as OutboxItem['references']) ?? undefined,
          fileAttachments: (meta.files as OutboxItem['fileAttachments']) ?? undefined,
          createdAt: msg.sentAt,
        })
      }
      void flushOutbox()
    },
    [conversationId],
  )

  const handleDiscardFailed = useCallback((tempId: string, parentId?: string) => {
    useChatOutbox.getState().dequeue(tempId)
    useChatStore.getState().removeMessage(tempId, parentId)
  }, [])

  return {
    handleSend,
    handleRetry,
    handleDiscardFailed,
    handleEdit,
    handlePin,
    handleToggleReaction,
  }
}
