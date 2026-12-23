import type { MessageReferenceHydrated } from '@agencyos/types'

export interface ChatUser {
  id: string
  firstName: string
  lastName: string
  avatarUrl?: string | null
  role?: string | null
  email?: string | null
  designation?: string | null
}

export interface ChatReaction {
  id: string
  messageId: string
  userId: string
  emoji: string
  user: ChatUser
}

export interface LatestThreadReplyPreview {
  sentAt: string
  sender: ChatUser | null
}

export interface ChatMessageMetadata {
  mentions?: { userIds: string[]; everyone: boolean; here: boolean }
  [key: string]: unknown
}

export interface ChatMessage {
  id: string
  conversationId: string
  serverSeq?: number | null
  updatedSeq?: number | null
  clientMessageId?: string | null
  senderId: string | null
  content: string
  messageType: string
  sentAt: string
  isEdited?: boolean
  editedAt?: string | null
  deletedAt?: string | null
  parentMessageId?: string | null
  alsoSendToMain?: boolean
  parentMessage?: {
    id: string
    content: string
    sender: ChatUser | null
  } | null
  quotedMessageId?: string | null
  quotedMessage?: QuotedMessage | null
  threadReplyCount?: number
  threadUnreadCount?: number
  lastThreadReplyAt?: string | null
  latestThreadReply?: LatestThreadReplyPreview | null
  isPinned?: boolean
  pinnedAt?: string | null
  pinnedById?: string | null
  metadata?: ChatMessageMetadata
  errored?: boolean
  sender: ChatUser | null
  reactions: ChatReaction[]
  readReceipts?: Array<{ userId: string; user: ChatUser }>
  references?: MessageReferenceHydrated[]
}

export interface ChatNotification {
  id: string
  type: string
  title?: string
  body?: string
  messageId: string
  parentMessageId?: string | null
  projectId: string | null
  entityType?: string | null
  entityId?: string | null
  isRead: boolean
  createdAt: string
  message: {
    id: string
    content: string
    sender: ChatUser | null
  } | null
  conversation: {
    id: string
    projectId: string | null
    project: { id: string; name: string } | null
  } | null
}

export interface ChatState {
  messages: ChatMessage[]
  threadMessages: Record<string, ChatMessage[]>
  typingUsers: Record<string, ReturnType<typeof setTimeout>>
  unreadCount: number
  pendingIds: Set<string>
  projectUnreadCounts: Record<string, number>
  activeConversationId: string | null

  setMessages: (msgs: ChatMessage[]) => void
  prependMessages: (msgs: ChatMessage[]) => void
  mergeMessages: (msgs: ChatMessage[]) => void
  addMessage: (msg: ChatMessage) => void
  updateMessage: (msg: ChatMessage) => void
  deleteMessage: (messageId: string, parentMessageId?: string | null) => void
  updateReactions: (messageId: string, reactions: ChatReaction[]) => void

  addPendingMessage: (msg: ChatMessage, tempId: string, parentId?: string) => void
  confirmMessage: (tempId: string, realMsg: ChatMessage, parentId?: string) => void
  failMessage: (tempId: string, parentId?: string) => void
  clearMessageError: (tempId: string, parentId?: string) => void
  removeMessage: (messageId: string, parentId?: string) => void
  editingMessageId: string | null
  setEditingMessageId: (messageId: string | null) => void

  setThreadMessages: (parentId: string, msgs: ChatMessage[]) => void
  addThreadMessage: (
    parentId: string,
    msg: ChatMessage,
    options?: { countUnread?: boolean },
  ) => void

  openThreadParentId: string | null
  setOpenThread: (parentId: string | null) => void
  clearThreadUnread: (parentId: string) => void

  setTyping: (userId: string) => void
  clearTyping: (userId: string) => void
  getTypingUserIds: () => string[]

  setUnreadCount: (count: number) => void
  incrementUnread: () => void

  incrementProjectUnread: (projectId: string) => void
  clearProjectUnread: (projectId: string) => void

  conversationUnreadCounts: Record<string, number>
  incrementConversationUnread: (conversationId: string) => void
  clearConversationUnread: (conversationId: string) => void

  setActiveConversation: (conversationId: string | null) => void

  setMessagePinned: (messageId: string, pinned: boolean) => void

  reset: () => void
}

export interface QuotedMessage {
  id: string
  content: string
  senderId: string | null
  messageType?: string
  sentAt?: string
  deletedAt?: string | null
  externalSenderName?: string | null
  metadata?: Record<string, unknown>
  sender: ChatUser | null
}
