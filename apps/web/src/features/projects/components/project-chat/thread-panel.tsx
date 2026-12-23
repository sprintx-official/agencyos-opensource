import { useEffect, useMemo, useRef, useState } from 'react'
import { useThread } from '../../api/chat'
import { useChatStore, type ChatUser } from '@/shared/lib/chat-store'
import { ChatMessage } from './chat-message'
import { readersOf, useConversationCursors } from './use-conversation-cursors'
import { ChatComposer } from './chat-composer'
import type { MentionPayload } from './editor/serialize'

interface ThreadPanelProps {
  scopeId: string
  projectId?: string
  conversationId?: string
  parentMessageId: string
  highlightReplyId?: string | null
  onHighlightDone?: () => void
  members: Array<{ user: ChatUser; isOnline: boolean }>
  onSend: (data: {
    content: string
    parentMessageId?: string
    alsoSendToMain?: boolean
    mentions?: { userIds: string[]; everyone: boolean; here: boolean } | string[]
    references?: Array<{ type: 'file' | 'doc' | 'blocker' | 'task'; id: string }>
    fileAttachments?: { fileId: string; fileName: string; fileSize: number; mimeType: string }[]
  }) => Promise<{ ok: boolean; error?: string }>
  onEdit: (messageId: string, content: string, mentions: MentionPayload) => void
  onDelete: (messageId: string) => void
  onToggleReaction: (messageId: string, emoji: string) => void
  onTyping: () => void
  onRetry: (messageId: string, parentId?: string) => Promise<void>
  onDiscardFailed: (messageId: string, parentId?: string) => void
  onClose: () => void
  isDm?: boolean
}

export function ThreadPanel({
  scopeId,
  projectId,
  conversationId,
  parentMessageId,
  highlightReplyId,
  onHighlightDone,
  members,
  onSend,
  onEdit,
  onDelete,
  onToggleReaction,
  onTyping,
  onRetry,
  onDiscardFailed,
  onClose,
  isDm,
}: ThreadPanelProps) {
  const messages = useChatStore((s) => s.messages)
  const threadMessages = useChatStore((s) => s.threadMessages)
  const repliesEndRef = useRef<HTMLDivElement>(null)
  const newDividerRef = useRef<HTMLDivElement>(null)
  const scrolledToDividerRef = useRef(false)
  const { readSeqs } = useConversationCursors(conversationId ?? scopeId)
  const users = useMemo(() => new Map(members.map((m) => [m.user.id, m.user])), [members])
  const rawParent = messages.find((m) => m.id === parentMessageId)
  const parentMessage = useMemo(
    () =>
      rawParent && {
        ...rawParent,
        readReceipts: readersOf(rawParent.serverSeq, rawParent.senderId ?? null, readSeqs, users),
      },
    [rawParent, readSeqs, users],
  )
  const rawReplies = threadMessages[parentMessageId]
  const replies = useMemo(
    () =>
      (rawReplies || []).map((r) => ({
        ...r,
        readReceipts: readersOf(r.serverSeq, r.senderId ?? null, readSeqs, users),
      })),
    [rawReplies, readSeqs, users],
  )
  const [flashHighlightId, setFlashHighlightId] = useState<string | null>(null)

  useEffect(() => {
    scrolledToDividerRef.current = false
    useChatStore.getState().setOpenThread(parentMessageId)
    return () => useChatStore.getState().setOpenThread(null)
  }, [parentMessageId])

  const threadUrl = projectId
    ? `/projects/${projectId}/chat/messages/${parentMessageId}/thread`
    : conversationId
      ? isDm
        ? `/dms/${conversationId}/messages/${parentMessageId}/thread`
        : `/channels/${conversationId}/messages/${parentMessageId}/thread`
      : null
  const { data: threadData, isLoading } = useThread(scopeId, parentMessageId, threadUrl)
  const firstUnreadReplyId = threadData?.firstUnreadReplyId ?? null

  useEffect(() => {
    if (highlightReplyId) return
    if (firstUnreadReplyId && !scrolledToDividerRef.current && newDividerRef.current) {
      scrolledToDividerRef.current = true
      newDividerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    repliesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [replies.length, highlightReplyId, firstUnreadReplyId])

  useEffect(() => {
    if (!highlightReplyId) return
    if (replies.length === 0 && highlightReplyId !== parentMessageId) return
    const el = document.getElementById(`msg-${highlightReplyId}`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlashHighlightId(highlightReplyId)
    const timer = setTimeout(() => {
      setFlashHighlightId(null)
      onHighlightDone?.()
    }, 2000)
    return () => clearTimeout(timer)
  }, [highlightReplyId, replies.length, parentMessageId, onHighlightDone])

  const handleSend = async (data: Parameters<typeof onSend>[0]) => {
    return onSend({ ...data, parentMessageId })
  }

  if (!parentMessage) return null

  return (
    <div className="w-full md:w-[380px] fixed md:relative inset-0 md:inset-auto border-l border-border flex flex-col bg-white z-20 animate-slide-in-right md:animate-none">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            className="md:hidden p-1 text-muted hover:text-ink rounded-md transition-colors -ml-1"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>
          <div>
            <h4 className="text-sm font-semibold text-ink">Thread</h4>
            <p className="text-[11px] text-muted mt-0.5">
              {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="hidden md:block p-1.5 text-muted hover:text-ink hover:bg-surface rounded-md transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="border-b border-border py-2 bg-surface/30">
          <ChatMessage
            message={parentMessage}
            members={members}
            isDm={isDm}
            canForward
            projectId={projectId}
            groupingMode="first"
            highlighted={flashHighlightId === parentMessage.id}
            onReply={() => {}}
            onToggleReaction={onToggleReaction}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-4 h-4 border-2 border-border border-t-ink rounded-full animate-spin" />
          </div>
        ) : replies.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-muted">
            <p className="text-xs">No replies yet</p>
            <p className="text-[10px] mt-1 text-muted/60">Start the conversation</p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 px-4 py-2.5">
              <div className="flex-1 h-px bg-border" />
              <span className="text-[10px] text-muted font-medium uppercase tracking-wider">
                {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
              </span>
              <div className="flex-1 h-px bg-border" />
            </div>
            {replies.map((reply, i) => (
              <div key={reply.id}>
                {reply.id === firstUnreadReplyId && (
                  <div ref={newDividerRef} className="flex items-center gap-3 px-4 py-1.5">
                    <div className="flex-1 h-px bg-red-400/60" />
                    <span className="text-[10px] text-red-500 font-semibold uppercase tracking-wider">
                      New
                    </span>
                    <div className="flex-1 h-px bg-red-400/60" />
                  </div>
                )}
                <ChatMessage
                  message={reply}
                  members={members}
                  isDm={isDm}
                  inThread
                  canForward
                  projectId={projectId}
                  groupingMode={
                    i === 0 || replies[i - 1].senderId !== reply.senderId ? 'first' : 'continuation'
                  }
                  highlighted={flashHighlightId === reply.id}
                  onReply={() => {}}
                  onToggleReaction={onToggleReaction}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onRetry={(id) => onRetry(id, parentMessageId)}
                  onDiscardFailed={(id) => onDiscardFailed(id, parentMessageId)}
                />
              </div>
            ))}
            <div ref={repliesEndRef} />
          </>
        )}
      </div>

      <div className="relative">
        <ChatComposer
          scopeId={scopeId}
          projectId={projectId}
          conversationId={conversationId}
          parentMessageId={parentMessageId}
          members={members}
          isDm={isDm}
          onSend={handleSend}
          onTyping={onTyping}
          placeholder="Reply in thread..."
          autoFocus
        />
      </div>
    </div>
  )
}
