import { create } from 'zustand'
import { mergeChatMessages } from './chat-message-merge'
import type { ChatMessage, ChatState, LatestThreadReplyPreview } from './chat-store-types'

export type {
  ChatMessage,
  ChatNotification,
  ChatReaction,
  ChatState,
  ChatUser,
  LatestThreadReplyPreview,
} from './chat-store-types'

function latestThreadReply(messages: ChatMessage[]): LatestThreadReplyPreview | null {
  let latest: ChatMessage | null = null
  for (const message of messages) {
    if (
      latest === null ||
      message.sentAt > latest.sentAt ||
      (message.sentAt === latest.sentAt && message.id > latest.id)
    ) {
      latest = message
    }
  }
  return latest ? { sentAt: latest.sentAt, sender: latest.sender } : null
}

function messageClientId(message: ChatMessage): string | null {
  if (message.clientMessageId) return message.clientMessageId
  const metadataClientId = message.metadata?.clientMessageId
  return typeof metadataClientId === 'string' ? metadataClientId : null
}

function lowestServerSeq(messages: ChatMessage[]): number | null {
  let lowest: number | null = null
  for (const m of messages) {
    if (m.serverSeq != null && (lowest === null || m.serverSeq < lowest)) lowest = m.serverSeq
  }
  return lowest
}

function clearTypingTimers(typingUsers: Record<string, ReturnType<typeof setTimeout>>): void {
  for (const handle of Object.values(typingUsers)) clearTimeout(handle)
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  threadMessages: {},
  typingUsers: {},
  unreadCount: 0,
  pendingIds: new Set(),
  projectUnreadCounts: {},
  conversationUnreadCounts: {},
  activeConversationId: null,
  editingMessageId: null,
  openThreadParentId: null,

  setMessages: (msgs) =>
    set((s) => {
      // keep in-flight/errored optimistic sends visible across server refetches
      const clientOnly = s.messages.filter((m) => m.id.startsWith('pending-'))
      return { messages: mergeChatMessages(clientOnly, msgs) }
    }),
  prependMessages: (msgs) => set((s) => ({ messages: mergeChatMessages(msgs, s.messages) })),
  mergeMessages: (msgs) => set((s) => ({ messages: mergeChatMessages(s.messages, msgs) })),
  addMessage: (msg) => set((s) => ({ messages: mergeChatMessages(s.messages, [msg]) })),
  updateMessage: (incoming) => {
    if (incoming.deletedAt) {
      get().deleteMessage(incoming.id, incoming.parentMessageId)
      return
    }
    set((s) => {
      const parentId = incoming.parentMessageId
      const held = (parentId ? s.threadMessages[parentId] : s.messages)?.find(
        (m) => m.id === incoming.id,
      )
      if (
        incoming.updatedSeq != null &&
        held?.updatedSeq != null &&
        incoming.updatedSeq < held.updatedSeq
      )
        return s
      const lowest = lowestServerSeq(s.messages)
      if (
        !held &&
        !parentId &&
        incoming.serverSeq != null &&
        lowest !== null &&
        incoming.serverSeq < lowest
      )
        return s
      const msg = {
        ...incoming,
        threadUnreadCount: incoming.threadUnreadCount ?? held?.threadUnreadCount,
        references: incoming.references ?? held?.references,
      }
      const messages = parentId
        ? s.messages.map((m) => (m.id === msg.id ? msg : m))
        : mergeChatMessages(s.messages, [msg])
      const threadMessages = parentId
        ? {
            ...s.threadMessages,
            [parentId]: mergeChatMessages(s.threadMessages[parentId] || [], [msg]),
          }
        : s.threadMessages
      return { messages, threadMessages }
    })
  },
  deleteMessage: (messageId, parentMessageId) =>
    set((s) => {
      if (parentMessageId) {
        const threadMsgs = s.threadMessages[parentMessageId] || []
        const wasPresent = threadMsgs.some((m) => m.id === messageId)
        const remaining = threadMsgs.filter((m) => m.id !== messageId)
        const preview = latestThreadReply(remaining)
        return {
          threadMessages: {
            ...s.threadMessages,
            [parentMessageId]: remaining,
          },
          messages: s.messages
            .filter((m) => m.id !== messageId)
            .map((m) =>
              wasPresent && m.id === parentMessageId
                ? {
                    ...m,
                    threadReplyCount: Math.max(0, (m.threadReplyCount || 0) - 1),
                    lastThreadReplyAt: preview?.sentAt ?? null,
                    latestThreadReply: preview,
                  }
                : m,
            ),
        }
      }
      return { messages: s.messages.filter((m) => m.id !== messageId) }
    }),
  updateReactions: (messageId, reactions) =>
    set((s) => {
      const messages = s.messages.map((m) => (m.id === messageId ? { ...m, reactions } : m))
      const threadMessages = { ...s.threadMessages }
      for (const parentId of Object.keys(threadMessages)) {
        threadMessages[parentId] = threadMessages[parentId].map((m) =>
          m.id === messageId ? { ...m, reactions } : m,
        )
      }
      return { messages, threadMessages }
    }),

  addPendingMessage: (msg, tempId, parentId) =>
    set((s) => {
      if (parentId) {
        const existing = s.threadMessages[parentId] || []
        const nextThreadMessages = [...existing, msg]
        const preview = latestThreadReply(nextThreadMessages)
        const mainWithParentStats = s.messages.map((m) =>
          m.id === parentId
            ? {
                ...m,
                threadReplyCount: (m.threadReplyCount || 0) + 1,
                lastThreadReplyAt: preview?.sentAt ?? null,
                latestThreadReply: preview,
              }
            : m,
        )
        return {
          threadMessages: { ...s.threadMessages, [parentId]: nextThreadMessages },
          messages: msg.alsoSendToMain
            ? mergeChatMessages(mainWithParentStats, [msg])
            : mainWithParentStats,
          pendingIds: new Set([...s.pendingIds, tempId]),
        }
      }
      return {
        messages: [...s.messages, msg],
        pendingIds: new Set([...s.pendingIds, tempId]),
      }
    }),

  confirmMessage: (tempId, realMsg, parentId) => {
    if (realMsg.deletedAt) {
      get().deleteMessage(tempId, parentId)
      set((s) => {
        const pendingIds = new Set(s.pendingIds)
        pendingIds.delete(tempId)
        return { pendingIds }
      })
      return
    }
    set((s) => {
      const newPending = new Set(s.pendingIds)
      newPending.delete(tempId)
      if (parentId) {
        const existing = s.threadMessages[parentId] || []
        const nextThreadMessages = mergeChatMessages(existing, [realMsg])
        const preview = latestThreadReply(nextThreadMessages)
        const messagesWithPreview = s.messages.map((message) =>
          message.id === parentId
            ? {
                ...message,
                lastThreadReplyAt: preview?.sentAt ?? null,
                latestThreadReply: preview,
              }
            : message,
        )
        return {
          threadMessages: {
            ...s.threadMessages,
            [parentId]: nextThreadMessages,
          },
          messages: realMsg.alsoSendToMain
            ? mergeChatMessages(messagesWithPreview, [realMsg])
            : messagesWithPreview.filter((message) => message.id !== tempId),
          pendingIds: newPending,
        }
      }
      return {
        messages: mergeChatMessages(s.messages, [realMsg]),
        pendingIds: newPending,
      }
    })
  },

  failMessage: (tempId, parentId) =>
    set((s) => {
      const newPending = new Set(s.pendingIds)
      newPending.delete(tempId)
      const markErrored = (arr: ChatMessage[]) =>
        arr.map((m) => (m.id === tempId ? { ...m, errored: true } : m))
      if (parentId) {
        const existing = s.threadMessages[parentId] || []
        return {
          threadMessages: { ...s.threadMessages, [parentId]: markErrored(existing) },
          messages: markErrored(s.messages),
          pendingIds: newPending,
        }
      }
      return {
        messages: markErrored(s.messages),
        pendingIds: newPending,
      }
    }),

  clearMessageError: (tempId, parentId) =>
    set((s) => {
      const clearErr = (arr: ChatMessage[]) =>
        arr.map((m) => (m.id === tempId ? { ...m, errored: false } : m))
      if (parentId) {
        const existing = s.threadMessages[parentId] || []
        return {
          threadMessages: { ...s.threadMessages, [parentId]: clearErr(existing) },
          messages: clearErr(s.messages),
          pendingIds: new Set([...s.pendingIds, tempId]),
        }
      }
      return {
        messages: clearErr(s.messages),
        pendingIds: new Set([...s.pendingIds, tempId]),
      }
    }),

  removeMessage: (messageId, parentId) =>
    set((s) => {
      if (parentId) {
        const existing = s.threadMessages[parentId] || []
        const wasPresent = existing.some((m) => m.id === messageId)
        const remaining = existing.filter((m) => m.id !== messageId)
        const preview = latestThreadReply(remaining)
        return {
          threadMessages: {
            ...s.threadMessages,
            [parentId]: remaining,
          },
          messages: s.messages
            .filter((m) => m.id !== messageId)
            .map((m) =>
              wasPresent && m.id === parentId
                ? {
                    ...m,
                    threadReplyCount: Math.max(0, (m.threadReplyCount || 0) - 1),
                    lastThreadReplyAt: preview?.sentAt ?? null,
                    latestThreadReply: preview,
                  }
                : m,
            ),
        }
      }
      return { messages: s.messages.filter((m) => m.id !== messageId) }
    }),

  setThreadMessages: (parentId, msgs) =>
    set((s) => {
      const existing = s.threadMessages[parentId] || []
      const clientOnly = existing.filter((m) => m.id.startsWith('pending-'))
      return {
        threadMessages: { ...s.threadMessages, [parentId]: mergeChatMessages(clientOnly, msgs) },
      }
    }),
  addThreadMessage: (parentId, msg, options) =>
    set((s) => {
      const existing = s.threadMessages[parentId] || []
      const clientId = messageClientId(msg)
      const isReplacement = existing.some(
        (m) => m.id === msg.id || (clientId && messageClientId(m) === clientId),
      )
      const nextThreadMessages = mergeChatMessages(existing, [msg])
      const preview = latestThreadReply(nextThreadMessages)
      const countsAsUnread =
        !isReplacement && options?.countUnread !== false && s.openThreadParentId !== parentId
      return {
        threadMessages: {
          ...s.threadMessages,
          [parentId]: nextThreadMessages,
        },
        messages: s.messages.map((m) =>
          m.id === parentId
            ? {
                ...m,
                threadReplyCount: isReplacement
                  ? m.threadReplyCount
                  : (m.threadReplyCount || 0) + 1,
                threadUnreadCount: countsAsUnread
                  ? (m.threadUnreadCount || 0) + 1
                  : m.threadUnreadCount,
                lastThreadReplyAt: preview?.sentAt ?? null,
                latestThreadReply: preview,
              }
            : m,
        ),
      }
    }),

  setOpenThread: (parentId) => set({ openThreadParentId: parentId }),
  clearThreadUnread: (parentId) =>
    set((s) => ({
      messages: s.messages.map((m) => (m.id === parentId ? { ...m, threadUnreadCount: 0 } : m)),
    })),

  setTyping: (userId) =>
    set((s) => {
      if (s.typingUsers[userId]) clearTimeout(s.typingUsers[userId])
      const timeout = setTimeout(() => get().clearTyping(userId), 3000)
      return { typingUsers: { ...s.typingUsers, [userId]: timeout } }
    }),
  clearTyping: (userId) =>
    set((s) => {
      const { [userId]: _, ...rest } = s.typingUsers
      return { typingUsers: rest }
    }),
  getTypingUserIds: () => Object.keys(get().typingUsers),

  setUnreadCount: (count) => set({ unreadCount: count }),
  incrementUnread: () => set((s) => ({ unreadCount: s.unreadCount + 1 })),

  setActiveConversation: (conversationId) =>
    set((s) => {
      if (s.activeConversationId === conversationId) return s
      clearTypingTimers(s.typingUsers)
      return { activeConversationId: conversationId, typingUsers: {} }
    }),

  incrementProjectUnread: (projectId) =>
    set((s) => ({
      projectUnreadCounts: {
        ...s.projectUnreadCounts,
        [projectId]: (s.projectUnreadCounts[projectId] || 0) + 1,
      },
    })),

  clearProjectUnread: (projectId) =>
    set((s) => ({
      projectUnreadCounts: { ...s.projectUnreadCounts, [projectId]: 0 },
    })),

  incrementConversationUnread: (conversationId) =>
    set((s) => ({
      conversationUnreadCounts: {
        ...s.conversationUnreadCounts,
        [conversationId]: (s.conversationUnreadCounts[conversationId] || 0) + 1,
      },
    })),

  clearConversationUnread: (conversationId) =>
    set((s) => ({
      conversationUnreadCounts: { ...s.conversationUnreadCounts, [conversationId]: 0 },
    })),

  setEditingMessageId: (messageId) => set({ editingMessageId: messageId }),

  setMessagePinned: (messageId, pinned) =>
    set((s) => {
      const messages = s.messages.map((m) => (m.id === messageId ? { ...m, isPinned: pinned } : m))
      const threadMessages = { ...s.threadMessages }
      for (const parentId of Object.keys(threadMessages)) {
        threadMessages[parentId] = threadMessages[parentId].map((m) =>
          m.id === messageId ? { ...m, isPinned: pinned } : m,
        )
      }
      return { messages, threadMessages }
    }),

  reset: () => {
    const { typingUsers } = get()
    clearTypingTimers(typingUsers)
    set({
      messages: [],
      threadMessages: {},
      typingUsers: {},
      pendingIds: new Set(),
      // unread counts are cross-conversation sidebar state; cleared per-conversation on mount
      activeConversationId: null,
      editingMessageId: null,
      openThreadParentId: null,
    })
  },
}))
