import type { MessageReferenceHydrated } from '@agencyos/types'
import type { ChatMessage, ChatReaction, LatestThreadReplyPreview } from '@/shared/lib/chat-store'
import { reactionEmojiToGlyph } from './reaction-emoji'

export interface ChatMessageRenderAttachment {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
  previewUrl?: string
  kind: 'image' | 'gif' | 'audio' | 'file'
}

export interface ChatMessageReactionGroup {
  emoji: string
  glyph: string
  count: number
  hasOwn: boolean
  reactions: ChatReaction[]
}

interface ChatMessageRenderModel {
  senderName: string
  isPending: boolean
  isErrored: boolean
  isPinned: boolean
  isOnlyEmoji: boolean
  canShowThread: boolean
  threadLabel: string | null
  threadReplyCount: number
  latestThreadReply: LatestThreadReplyPreview | null
  isMainTimelineThreadReply: boolean
  parentPreviewText: string | null
  parentSenderName: string | null
  attachments: ChatMessageRenderAttachment[]
  reactionGroups: Record<string, ChatMessageReactionGroup>
  references: MessageReferenceHydrated[]
}

export function chatMessageFileAttachments(message: ChatMessage): ChatMessageRenderAttachment[] {
  const rawFiles = (message.metadata?.files || []) as Array<{
    fileId: string
    fileName: string
    fileSize: number
    mimeType: string
    previewUrl?: string
  }>
  return rawFiles.map((file) => ({
    ...file,
    kind: attachmentKind(file.mimeType),
  }))
}

export function buildChatMessageRenderModel(
  message: ChatMessage,
  options: {
    currentUserId?: string
    signedFileUrls?: Record<string, string>
  } = {},
): ChatMessageRenderModel {
  const senderName = message.sender
    ? [message.sender.firstName, message.sender.lastName].filter(Boolean).join(' ') || 'Unknown'
    : 'Unknown'
  const attachments = chatMessageFileAttachments(message).map((file) => ({
    ...file,
    previewUrl: options.signedFileUrls?.[file.fileId] || file.previewUrl,
  }))
  const threadReplyCount = message.threadReplyCount ?? 0
  const threadUnreadCount = message.threadUnreadCount ?? 0
  const parentSenderName = message.parentMessage?.sender
    ? [message.parentMessage.sender.firstName, message.parentMessage.sender.lastName]
        .filter(Boolean)
        .join(' ') || 'Unknown'
    : null

  return {
    senderName,
    isPending: message.id.startsWith('pending-') && !message.errored,
    isErrored: message.errored === true,
    isPinned: message.isPinned === true,
    isOnlyEmoji:
      /^[\p{Extended_Pictographic}\u{FE0F}\u{200D}\s]{1,11}$/u.test(message.content.trim()) &&
      message.content.trim().length <= 11,
    canShowThread: threadReplyCount > 0,
    threadLabel:
      threadUnreadCount > 0
        ? `${threadUnreadCount} new ${threadUnreadCount === 1 ? 'reply' : 'replies'}`
        : threadReplyCount > 0
          ? `${threadReplyCount} ${threadReplyCount === 1 ? 'reply' : 'replies'}`
          : null,
    threadReplyCount,
    latestThreadReply: message.latestThreadReply ?? null,
    isMainTimelineThreadReply: !!message.parentMessageId && message.alsoSendToMain === true,
    parentPreviewText: message.parentMessage?.content ?? null,
    parentSenderName,
    attachments,
    reactionGroups: groupReactions(message.reactions ?? [], options.currentUserId),
    references: message.references ?? [],
  }
}

function groupReactions(
  reactions: ChatReaction[],
  currentUserId?: string,
): Record<string, ChatMessageReactionGroup> {
  return reactions.reduce<Record<string, ChatMessageReactionGroup>>((acc, reaction) => {
    const group =
      acc[reaction.emoji] ??
      ({
        emoji: reaction.emoji,
        glyph: reactionEmojiToGlyph(reaction.emoji),
        count: 0,
        hasOwn: false,
        reactions: [],
      } satisfies ChatMessageReactionGroup)
    group.count += 1
    group.hasOwn ||= !!currentUserId && reaction.userId === currentUserId
    group.reactions.push(reaction)
    acc[reaction.emoji] = group
    return acc
  }, {})
}

function attachmentKind(mimeType: string): ChatMessageRenderAttachment['kind'] {
  if (mimeType === 'image/gif') return 'gif'
  if (mimeType.startsWith('image/')) return 'image'
  if (mimeType.startsWith('audio/')) return 'audio'
  return 'file'
}
