import { useState, useRef, useCallback } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useIsUserOnline } from '@/shared/lib/presence-store'
import { GHAZI_USER_ID } from '@/features/projects/ghazi'
import { useSignedFileUrls } from './use-signed-file-urls'
import { useMentionGlow } from './use-mention-glow'
import type { ChatMessage as ChatMessageType, ChatUser } from '@/shared/lib/chat-store'
import { useChatStore } from '@/shared/lib/chat-store'
import { EmojiPicker } from './emoji-picker'
import { ChatMessageContextMenu } from './chat-message-context-menu'
import { MessageHoverToolbar } from './message-hover-toolbar'
import { QuotedMessageCard } from './quoted-message-card'
import { useMessageQuote } from './use-message-quote'
import { MessageMarkdown } from './message-markdown'
import { MessageEditor } from './message-editor'
import { MessageReactions } from './message-reactions'
import { renderSpecialMessage } from './system-card'
import { MessageAttachments } from './message-attachments'
import { MessageErrorPill } from './message-error-pill'
import {
  buildChatMessageRenderModel,
  chatMessageFileAttachments,
} from './chat-message-render-model'
import type { ForwardedFromMetadata } from '@agencyos/types'
import { ForwardedMessageCard } from '@/features/forward-message/components/forwarded-message-card'
import { getContextMenuImageId } from './message-image-context'
import type { MentionPayload } from './editor/serialize'
import { ThreadReplyPreview } from './thread-reply-preview'
import { shouldUseNativeMessageContextMenu } from './message-context-menu-behavior'
import { getChatMessageVisualStateClasses } from './chat-message-visual-state'
import { MessageContinuationTimestamp } from './message-continuation-timestamp'
import { ThreadReplySummary } from './thread-reply-summary'
import { ThreadConnectedBody } from './thread-connected-body'

interface ChatMessageProps {
  message: ChatMessageType
  members?: Array<{ user: ChatUser; isOnline: boolean }>
  groupingMode?: 'first' | 'continuation'
  highlighted?: boolean
  threadOpen?: boolean
  isDm?: boolean
  canForward?: boolean
  projectId?: string
  inThread?: boolean
  onReply: (messageId: string, replyId?: string) => void
  onJumpToMessage?: (messageId: string) => void
  onToggleReaction: (messageId: string, emoji: string) => void
  onEdit: (messageId: string, content: string, mentions: MentionPayload) => void
  onDelete: (messageId: string) => void
  onPin?: (messageId: string, pin: boolean) => void
  onRetry?: (messageId: string) => void
  onDiscardFailed?: (messageId: string) => void
  onAskGhazi?: () => void
  onVerifyGhazi?: (messageId: string) => void
  showReadReceipts?: boolean
}

export function ChatMessage({
  message,
  members,
  groupingMode = 'first',
  highlighted,
  threadOpen,
  isDm,
  canForward,
  projectId,
  inThread,
  onReply,
  onJumpToMessage,
  onToggleReaction,
  onEdit,
  onDelete,
  onPin,
  onRetry,
  onDiscardFailed,
  onAskGhazi,
  onVerifyGhazi,
  showReadReceipts,
}: ChatMessageProps) {
  const [contextMenu, setContextMenu] = useState<{
    x: number
    y: number
    imageFileId?: string
  } | null>(null)
  const [shouldAnimate] = useState(() => Date.now() - new Date(message.sentAt).getTime() < 2000)
  const isEditing = useChatStore((s) => s.editingMessageId === message.id)
  const setEditingMessageId = useChatStore((s) => s.setEditingMessageId)
  const setIsEditing = useCallback(
    (v: boolean) => setEditingMessageId(v ? message.id : null),
    [message.id, setEditingMessageId],
  )
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [poppedKey, setPoppedKey] = useState<string | null>(null)
  const bubbleRef = useRef<HTMLDivElement | null>(null)
  const emojiAnchorRef = useRef<HTMLElement | null>(null)
  const userId = useAuthStore((s) => s.user?.id)
  const { quoted, startQuote } = useMessageQuote(message)
  const mentions = (message.metadata?.mentions || []) as string[]
  useMentionGlow(bubbleRef, mentions, userId)
  const userRole = useAuthStore((s) => s.user?.role)
  const isOwn = message.senderId === userId
  const canDelete = isOwn || userRole === 'OWNER'
  const isAi = message.metadata?.ai === true || message.senderId === GHAZI_USER_ID
  const isSenderOnline = useIsUserOnline(isAi ? undefined : message.senderId)
  const rawFiles = chatMessageFileAttachments(message)
  const fetchedUrls = useSignedFileUrls(rawFiles)
  const renderModel = buildChatMessageRenderModel(message, {
    currentUserId: userId,
    signedFileUrls: fetchedUrls,
  })
  const isPending = renderModel.isPending
  const isErrored = renderModel.isErrored
  const forwardedFrom = message.metadata?.forwardedFrom as ForwardedFromMetadata | undefined
  const senderName = renderModel.senderName
  const reactionGroups = renderModel.reactionGroups
  const isOnlyEmoji = renderModel.isOnlyEmoji
  const linkPreview = message.metadata?.linkPreview as
    | { url: string; title: string; description: string; image?: string; siteName?: string }
    | undefined
  const files = renderModel.attachments
  const formatTime = (dateStr: string) =>
    new Date(dateStr).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const special = renderSpecialMessage(message, senderName, onReply, onAskGhazi)
  if (special) return special
  const hasThreadReplies = message.threadReplyCount != null && message.threadReplyCount > 0
  return (
    <div
      ref={bubbleRef}
      id={`msg-${message.id}`}
      className={[
        'group relative border-l-2 transition-colors',
        groupingMode === 'first' ? 'px-5 pt-2 pb-1' : 'px-5 pt-px pb-0.5',
        getChatMessageVisualStateClasses({ highlighted, threadOpen, isErrored }),
        isPending ? 'opacity-60' : '',
        shouldAnimate ? 'motion-safe:animate-message-in' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onContextMenu={(e) => {
        if (isPending || isEditing) return
        if (shouldUseNativeMessageContextMenu(e.target, e.currentTarget)) return
        e.preventDefault()
        setContextMenu({
          x: e.clientX,
          y: e.clientY,
          imageFileId: getContextMenuImageId(e.target),
        })
      }}
    >
      {!isEditing && !isPending && (
        <MessageHoverToolbar
          messageId={message.id}
          isPinned={message.isPinned}
          isOwn={isOwn}
          canDelete={canDelete}
          onReply={onReply}
          onQuote={startQuote}
          onToggleReaction={onToggleReaction}
          onToggleEmojiPicker={(anchor) => {
            emojiAnchorRef.current = anchor
            setShowEmojiPicker((v) => !v)
          }}
          onPin={onPin}
          onEdit={() => setIsEditing(true)}
          onDelete={onDelete}
          onVerifyGhazi={!isAi && onVerifyGhazi ? () => onVerifyGhazi(message.id) : undefined}
        />
      )}
      <div className="flex gap-3">
        {groupingMode === 'first' ? (
          <UserAvatar
            name={senderName}
            src={message.sender?.avatarUrl}
            userId={message.senderId ?? undefined}
            size="md"
            className="w-9 h-9"
            isOnline={message.senderId != null && !isAi ? isSenderOnline : undefined}
          />
        ) : (
          <MessageContinuationTimestamp sentAt={message.sentAt} />
        )}
        <div className="flex-1 min-w-0">
          {message.isPinned && groupingMode === 'first' && (
            <div className="flex items-center gap-1 mb-1 text-[10px] text-amber-600">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                <path d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
              </svg>
              <span className="font-medium">Pinned</span>
            </div>
          )}
          {groupingMode === 'first' && (
            <div className="flex items-baseline gap-2 mb-0.5">
              <span className="text-[13px] font-semibold text-ink">{senderName}</span>
              {isAi && (
                <span className="rounded bg-warm px-1.5 py-0.5 text-[10px] font-medium leading-none text-muted">
                  Ghazi · AI
                </span>
              )}
              <span
                title={new Date(message.sentAt).toLocaleString()}
                className="text-[11px] text-muted tabular-nums"
              >
                {formatTime(message.sentAt)}
              </span>
            </div>
          )}
          {isEditing ? (
            <MessageEditor
              content={message.content}
              mentions={message.metadata?.mentions}
              references={message.references}
              members={members}
              isDm={isDm}
              onSave={(content, nextMentions) => {
                onEdit(message.id, content, nextMentions)
                setIsEditing(false)
              }}
              onCancel={() => setIsEditing(false)}
            />
          ) : (
            <>
              <ThreadConnectedBody hasReplies={hasThreadReplies && groupingMode === 'first'}>
                {renderModel.isMainTimelineThreadReply && !inThread && message.parentMessageId && (
                  <ThreadReplyPreview
                    parentSenderName={renderModel.parentSenderName}
                    parentPreviewText={renderModel.parentPreviewText}
                    onOpen={() => onReply(message.parentMessageId!, message.id)}
                  />
                )}
                {quoted && (
                  <QuotedMessageCard
                    quoted={quoted}
                    currentUserId={userId}
                    onJumpTo={onJumpToMessage}
                  />
                )}
                {forwardedFrom ? (
                  <ForwardedMessageCard
                    content={message.content}
                    metadata={message.metadata}
                    forwardedFrom={forwardedFrom}
                    members={members}
                  />
                ) : (
                  <>
                    {isOnlyEmoji ? (
                      <div className="text-3xl leading-normal py-0.5">{message.content}</div>
                    ) : (
                      <MessageMarkdown
                        content={message.content}
                        isEdited={message.isEdited}
                        mentions={message.metadata?.mentions}
                        members={members}
                      />
                    )}
                    <MessageAttachments
                      messageId={message.id}
                      files={files}
                      references={message.references}
                      linkPreview={linkPreview}
                    />
                  </>
                )}
                {hasThreadReplies && (
                  <ThreadReplySummary
                    replyCount={message.threadReplyCount ?? 0}
                    unreadCount={message.threadUnreadCount ?? 0}
                    latestReply={renderModel.latestThreadReply}
                    fallbackReplyAt={message.lastThreadReplyAt}
                    onOpen={() => onReply(message.id)}
                  />
                )}
              </ThreadConnectedBody>
              <MessageReactions
                reactionGroups={reactionGroups}
                poppedKey={poppedKey}
                userId={userId}
                messageId={message.id}
                onToggleReaction={onToggleReaction}
                onSetPoppedKey={(k) => setPoppedKey(k)}
                onOpenEmojiPicker={(anchor) => {
                  emojiAnchorRef.current = anchor
                  setShowEmojiPicker(true)
                }}
              />
              {isPending && (
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted/70">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  Waiting to send
                </span>
              )}
              {isErrored && (
                <MessageErrorPill
                  messageId={message.id}
                  onRetry={onRetry}
                  onDiscard={onDiscardFailed}
                />
              )}
              {showReadReceipts && (message.readReceipts || []).length > 0 && isOwn && (
                <div className="flex items-center gap-1 mt-1">
                  <span className="text-[10px] text-muted/50">Seen by</span>
                  <div className="flex -space-x-1">
                    {(message.readReceipts || []).slice(0, 5).map((r) => (
                      <UserAvatar
                        key={r.userId}
                        name={`${r.user.firstName} ${r.user.lastName}`}
                        src={r.user.avatarUrl}
                        userId={r.userId}
                        size="xs"
                        className="border border-white"
                      />
                    ))}
                    {(message.readReceipts || []).length > 5 && (
                      <span className="text-[9px] text-muted/50 ml-1">
                        +{(message.readReceipts || []).length - 5}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {contextMenu && (
        <ChatMessageContextMenu
          message={message}
          projectId={projectId}
          members={members}
          position={contextMenu}
          isOwn={isOwn}
          isDm={isDm}
          isAi={isAi}
          isPending={isPending}
          isErrored={isErrored}
          canDelete={canDelete}
          canForward={canForward}
          userRole={userRole}
          onReply={onReply}
          onQuote={startQuote}
          onToggleReaction={onToggleReaction}
          onPin={onPin}
          onEdit={() => setIsEditing(true)}
          onDelete={onDelete}
          onVerifyGhazi={onVerifyGhazi}
          onClose={() => setContextMenu(null)}
        />
      )}
      {showEmojiPicker && (
        <EmojiPicker
          anchorRef={emojiAnchorRef}
          onSelect={(emoji) => {
            onToggleReaction(message.id, emoji)
            setShowEmojiPicker(false)
          }}
          onClose={() => setShowEmojiPicker(false)}
        />
      )}
    </div>
  )
}
