import React, { useCallback, useMemo } from 'react'
import { type ChatMessage as ChatMessageType, type ChatUser } from '@/shared/lib/chat-store'
import { ChatMessage } from './chat-message'
import type { MentionPayload } from './editor/serialize'
import { getChatMessageGroupingMode } from './chat-message-grouping'
import { ChatDateDivider } from './chat-date-divider'
import { ChatMessageListSkeleton } from './chat-message-list-skeleton'
import { readersOf, useConversationCursors } from './use-conversation-cursors'
import type { JumpTarget } from './use-chat-jump-to-date'

function getDateKey(dateStr: string) {
  return new Date(dateStr).toDateString()
}

interface ChatMessageListProps {
  conversationId?: string | null
  messages: ChatMessageType[]
  members?: Array<{ user: ChatUser; isOnline: boolean }>
  isDm?: boolean
  canForward?: boolean
  projectId?: string
  isLoading: boolean
  loadingMore: boolean
  userId: string | undefined
  highlightedMessageId: string | null
  openThreadId?: string | null
  lastReadTimestamp: string | null
  onReply: (messageId: string, replyId?: string) => void
  onJumpToMessage?: (messageId: string) => void
  onJumpToDate?: (target: JumpTarget) => void
  onToggleReaction: (messageId: string, emoji: string) => void
  onEdit: (messageId: string, content: string, mentions: MentionPayload) => void
  onDelete: (messageId: string) => void
  onPin: (messageId: string, pin: boolean) => void
  onRetry?: (messageId: string) => void
  onDiscardFailed?: (messageId: string) => void
  onAskGhazi?: () => void
  onVerifyGhazi?: (messageId: string) => void
  onScroll: () => void
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
  messagesEndRef: React.RefObject<HTMLDivElement | null>
  unreadDividerRef?: (el: HTMLDivElement | null) => void
}

export function ChatMessageList({
  conversationId,
  messages,
  members,
  isDm,
  canForward,
  projectId,
  isLoading,
  loadingMore,
  userId,
  highlightedMessageId,
  openThreadId,
  lastReadTimestamp,
  onReply,
  onJumpToMessage,
  onJumpToDate,
  onToggleReaction,
  onEdit,
  onDelete,
  onPin,
  onRetry,
  onDiscardFailed,
  onAskGhazi,
  onVerifyGhazi,
  onScroll,
  scrollContainerRef,
  messagesEndRef,
  unreadDividerRef,
}: ChatMessageListProps) {
  const { readSeqs } = useConversationCursors(conversationId)
  const users = useMemo(() => new Map((members ?? []).map((m) => [m.user.id, m.user])), [members])
  const messagesWithReaders = useMemo(
    () =>
      messages.map((m) => ({
        ...m,
        readReceipts: readersOf(m.serverSeq, m.senderId ?? null, readSeqs, users),
      })),
    [messages, readSeqs, users],
  )
  const renderMessages = useCallback(() => {
    if (messagesWithReaders.length === 0 && !isLoading) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <svg
            aria-hidden
            viewBox="0 0 64 64"
            className="h-16 w-16 text-muted/50"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M12 20 h40 a4 4 0 0 1 4 4 v20 a4 4 0 0 1 -4 4 h-16 l-8 8 v-8 h-16 a4 4 0 0 1 -4 -4 v-20 a4 4 0 0 1 4 -4 z" />
            <path d="M22 30 h20 M22 38 h12" />
          </svg>
          <p className="text-sm text-muted">This is where the work gets loud. Say hi.</p>
        </div>
      )
    }

    let lastOwnIdx = -1
    for (let i = messagesWithReaders.length - 1; i >= 0; i--) {
      if (messagesWithReaders[i].senderId === userId) {
        lastOwnIdx = i
        break
      }
    }

    const elements: React.ReactNode[] = []
    let lastDateKey = ''
    let shownNewLine = false
    let dividerJustRendered = false
    let prevMsg: ChatMessageType | null = null

    messagesWithReaders.forEach((msg, i) => {
      const dateKey = getDateKey(msg.sentAt)
      if (dateKey !== lastDateKey) {
        lastDateKey = dateKey
        dividerJustRendered = true
        elements.push(
          <ChatDateDivider key={`date-${dateKey}`} sentAt={msg.sentAt} onJump={onJumpToDate} />,
        )
      }

      if (
        !shownNewLine &&
        lastReadTimestamp &&
        new Date(msg.sentAt) > new Date(lastReadTimestamp) &&
        msg.senderId !== userId
      ) {
        shownNewLine = true
        dividerJustRendered = true
        elements.push(
          <div
            key="unread-line"
            ref={unreadDividerRef}
            className="sticky top-0 z-10 flex items-center gap-4 px-5 py-2 bg-white/95 backdrop-blur-sm"
          >
            <div className="flex-1 h-px bg-red-400/60" />
            <span className="text-[10px] text-red-500 font-medium uppercase tracking-wider">
              New
            </span>
            <div className="flex-1 h-px bg-red-400/60" />
          </div>,
        )
      }

      const groupingMode = getChatMessageGroupingMode(prevMsg, msg, dividerJustRendered)
      dividerJustRendered = false
      prevMsg = msg

      elements.push(
        <ChatMessage
          key={msg.id}
          message={msg}
          members={members}
          isDm={isDm}
          canForward={canForward}
          projectId={projectId}
          groupingMode={groupingMode}
          highlighted={highlightedMessageId === msg.id}
          threadOpen={openThreadId === msg.id}
          onReply={onReply}
          onJumpToMessage={onJumpToMessage}
          onToggleReaction={onToggleReaction}
          onEdit={onEdit}
          onDelete={onDelete}
          onPin={onPin}
          onRetry={onRetry}
          onDiscardFailed={onDiscardFailed}
          onAskGhazi={onAskGhazi}
          onVerifyGhazi={onVerifyGhazi}
          showReadReceipts={i === lastOwnIdx}
        />,
      )
    })

    return elements
  }, [
    messagesWithReaders,
    members,
    isDm,
    canForward,
    projectId,
    isLoading,
    userId,
    highlightedMessageId,
    openThreadId,
    lastReadTimestamp,
    onReply,
    onJumpToMessage,
    onJumpToDate,
    onToggleReaction,
    onEdit,
    onDelete,
    onPin,
    onRetry,
    onDiscardFailed,
    onAskGhazi,
    onVerifyGhazi,
    unreadDividerRef,
  ])

  return (
    <div ref={scrollContainerRef} onScroll={onScroll} className="flex-1 overflow-y-auto">
      {loadingMore && (
        <div className="flex justify-center py-3">
          <div className="w-4 h-4 border-2 border-border border-t-ink rounded-full animate-spin" />
        </div>
      )}

      {isLoading ? (
        <ChatMessageListSkeleton />
      ) : (
        <>
          {renderMessages()}
          <div ref={messagesEndRef} />
        </>
      )}
    </div>
  )
}
