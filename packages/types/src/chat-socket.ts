/** Wire contract for the realtime chat socket, shared by the API and every client. */

export type CallKind = 'audio' | 'video'

export type CallRecipientState =
  | 'CALLING'
  | 'RINGING'
  | 'ANSWERING'
  | 'JOINED'
  | 'DECLINED'
  | 'BUSY'
  | 'MISSED'
  | 'REMOVED'

export const CHAT_EVENTS = {
  join: 'chat:join',
  leave: 'chat:leave',
  send: 'chat:send',
  edit: 'chat:edit',
  delete: 'chat:delete',
  react: 'chat:react',
  pin: 'chat:pin',
  read: 'chat:read',
  cursor: 'chat:cursor',
  forward: 'chat:forward',
  typing: 'chat:typing',
  message: 'chat:message',
  messageUpdated: 'chat:message:updated',
  messageDeleted: 'chat:message:deleted',
  reaction: 'chat:reaction',
  threadMessage: 'chat:thread:message',
} as const

export interface ChatFileAttachmentInput {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
  fileType?: string
  storageUrl?: string
  previewUrl?: string
  width?: number
  height?: number
  durationMs?: number
  /** Voice notes: normalised peak per bar (0–1), drawn as the waveform. */
  waveform?: number[]
}

export interface ChatSendPayload {
  conversationId: string
  /** Message text. The server field is `content` — never `body`. */
  content: string
  parentMessageId?: string
  alsoSendToMain?: boolean
  quotedMessageId?: string
  mentions?: unknown
  fileAttachments?: ChatFileAttachmentInput[]
  references?: unknown
  /** Client-generated idempotency key. A retry with the same id returns the
   * existing message instead of creating a duplicate. */
  clientMessageId?: string
  /** Client-only: the row is showing optimistically while its attachment uploads.
   * The outbox drain skips it until the upload resolves and clears this flag. */
  awaitingUpload?: boolean
}

export interface ChatEditPayload {
  conversationId: string
  messageId: string
  content: string
  mentions?: {
    userIds: string[]
    everyone: boolean
    here: boolean
  }
}

export interface ChatDeletePayload {
  conversationId: string
  messageId: string
}

export interface ChatReactPayload {
  conversationId: string
  messageId: string
  emoji: string
  react?: boolean
}

export interface ChatPinPayload {
  conversationId: string
  messageId: string
  pin: boolean
}

export interface ChatReadPayload {
  conversationId: string
  messageIds: string[]
}

export interface ChatForwardPayload {
  sourceMessageId: string
  targetConversationIds: string[]
}

export interface ChatForwardAck {
  ok: boolean
  count?: number
  error?: string
}

export interface ChatAck {
  ok: boolean
  error?: string
}

export interface ChatSendAck<TMessage = unknown> {
  ok: boolean
  error?: string
  message?: TMessage
}

export interface ChatQuotedMessage {
  id: string
  content: string
  senderId: string | null
  messageType?: string
  sentAt?: string
  deletedAt?: string | null
  externalSenderName?: string | null
  metadata?: Record<string, unknown>
  sender: {
    id: string
    firstName: string | null
    lastName: string | null
    avatarUrl?: string | null
  } | null
}

/** Broadcast unwrapped for `chat:message` / `chat:message:updated`. */
export interface ChatWireMessage {
  id: string
  conversationId: string
  senderId: string | null
  senderType: string
  content: string
  messageType: string
  sentAt: string
  parentMessageId: string | null
  alsoSendToMain: boolean
  parentMessage?: {
    id: string
    content: string
    sender: {
      id: string
      firstName: string | null
      lastName: string | null
      avatarUrl?: string | null
    } | null
  } | null
  quotedMessageId?: string | null
  quotedMessage?: ChatQuotedMessage | null
  isEdited: boolean
  editedAt: string | null
  deletedAt: string | null
  isPinned: boolean
  threadReplyCount: number
  lastThreadReplyAt: string | null
  latestThreadReply?: {
    sentAt: string
    sender: {
      id: string
      firstName: string | null
      lastName: string | null
      avatarUrl?: string | null
    } | null
  } | null
  metadata: Record<string, unknown>
  sender: {
    id: string
    firstName: string | null
    lastName: string | null
    avatarUrl?: string | null
  } | null
  reactions: Array<{ emoji: string; userId: string; user?: { id: string } | null }>
  references?: unknown[]
  clientMessageId?: string | null
  serverSeq?: number | null
  updatedSeq?: number | null
}

export interface ChatMessageDeletedEvent {
  conversationId: string
  messageId: string
  parentMessageId?: string | null
  deletedAt: string
  updatedSeq: number | null
}

export interface ChatReactionEvent<TReaction = unknown> {
  conversationId: string
  messageId: string
  parentMessageId?: string | null
  reactions: TReaction[]
  updatedSeq: number | null
}

export interface ChatThreadMessageEvent<TMessage = ChatWireMessage> {
  parentMessageId: string
  message: TMessage
}

export interface ChatTypingEvent {
  conversationId: string
  userId: string
}

export interface ChatCursorEvent {
  conversationId: string
  userId: string
  deliveredSeq: number
  readSeq: number
}

export interface CallIncomingEvent {
  huddleId: string
  conversationId: string
  callKind: CallKind
  conversationName: string
  projectId: string | null
  meetingId?: string | null
  ringingReceipt?: string
  expiresAt?: string
  direct?: boolean
  startedBy: {
    id: string
    name: string
    avatarUrl: string | null
  }
}

export interface CallIncomingCancelledEvent {
  huddleId: string
}

export interface CallDeclinedEvent {
  huddleId: string
  userId: string
  userName: string
}

export type HuddleRecipientStatus = CallRecipientState

export interface HuddleRecipientView {
  userId: string
  name: string
  avatarUrl: string | null
  status: HuddleRecipientStatus
}

export interface HuddleRecipientUpdateData {
  type: 'recipient:update'
  huddleId: string
  userId: string
  status: HuddleRecipientStatus
}
