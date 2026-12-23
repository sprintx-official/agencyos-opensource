import { useEffect, useRef, type RefObject } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import type { ChatMessage } from '@/shared/lib/chat-store'

interface UseChatReadTrackingInput {
  messages: ChatMessage[]
  isAtBottomRef: RefObject<boolean>
  scrollContainerRef: RefObject<HTMLDivElement | null>
  isAtBottom: boolean
  isScrollInitialized: boolean
  markRead: (messageIds: string[], readSeq?: number) => void
  readSeqOf: (userId: string) => number
  markThreadRead: (parentMessageId: string, throughMessageId: string) => Promise<boolean>
  onThreadRead: () => void
  triggerReadCursor: () => void
}

const READ_RESEND_AFTER_MS = 10_000

interface VisibleThreadReply {
  parentMessageId: string
  throughMessageId: string
}

export function visibleCrossPostedThreadReplies(
  messages: ChatMessage[],
  currentUserId: string,
  isVisible: (messageId: string) => boolean,
): VisibleThreadReply[] {
  return messages.flatMap((message) => {
    if (
      message.senderId === currentUserId ||
      !message.parentMessageId ||
      !message.alsoSendToMain ||
      !isVisible(message.id)
    ) {
      return []
    }

    return [{ parentMessageId: message.parentMessageId, throughMessageId: message.id }]
  })
}

export async function markVisibleThreadRepliesRead(input: {
  replies: VisibleThreadReply[]
  markThreadRead: (parentMessageId: string, throughMessageId: string) => Promise<boolean>
  onAdvanced: () => void
}): Promise<void> {
  const results = await Promise.all(
    input.replies.map((reply) =>
      input.markThreadRead(reply.parentMessageId, reply.throughMessageId),
    ),
  )
  if (results.some(Boolean)) input.onAdvanced()
}

export function useChatReadTracking({
  messages,
  isAtBottomRef,
  scrollContainerRef,
  isAtBottom,
  isScrollInitialized,
  markRead,
  readSeqOf,
  markThreadRead,
  onThreadRead,
  triggerReadCursor,
}: UseChatReadTrackingInput) {
  const messagesRef = useRef(messages)
  const pendingThreadReadsRef = useRef(new Set<string>())
  const completedThreadReadsRef = useRef(new Set<string>())
  const requestedReadsRef = useRef(new Map<string, number>())
  messagesRef.current = messages

  useEffect(() => {
    const markEligibleMessagesRead = () => {
      const container = scrollContainerRef.current
      const isCurrentlyAtBottom = container
        ? container.scrollHeight - container.scrollTop - container.clientHeight < 50
        : false
      isAtBottomRef.current = isCurrentlyAtBottom

      if (!isScrollInitialized || document.visibilityState !== 'visible' || !document.hasFocus()) {
        return
      }

      const currentUserId = useAuthStore.getState().user?.id
      if (!currentUserId || !container) return
      const visibleReplies = visibleCrossPostedThreadReplies(
        messagesRef.current,
        currentUserId,
        (messageId) => isMessageVisible(container, messageId),
      ).filter(
        (reply) =>
          !pendingThreadReadsRef.current.has(reply.throughMessageId) &&
          !completedThreadReadsRef.current.has(reply.throughMessageId),
      )
      for (const reply of visibleReplies) {
        pendingThreadReadsRef.current.add(reply.throughMessageId)
      }
      if (visibleReplies.length > 0) {
        void markVisibleThreadRepliesRead({
          replies: visibleReplies,
          markThreadRead: async (parentMessageId, throughMessageId) => {
            const advanced = await markThreadRead(parentMessageId, throughMessageId)
            pendingThreadReadsRef.current.delete(throughMessageId)
            if (advanced) completedThreadReadsRef.current.add(throughMessageId)
            return advanced
          },
          onAdvanced: onThreadRead,
        })
      }

      if (!isCurrentlyAtBottom) return
      const now = Date.now()
      const requested = requestedReadsRef.current
      const unread = messagesRef.current
        .filter(
          (message) =>
            message.senderId !== currentUserId &&
            (message.serverSeq ?? 0) > readSeqOf(currentUserId) &&
            now - (requested.get(message.id) ?? -Infinity) >= READ_RESEND_AFTER_MS,
        )
        .slice(-20)

      if (unread.length > 0) {
        for (const message of unread) requested.set(message.id, now)
        markRead(
          unread.map((message) => message.id),
          Math.max(...unread.map((message) => message.serverSeq ?? 0)),
        )
      }
      triggerReadCursor()
    }

    markEligibleMessagesRead()
    const container = scrollContainerRef.current
    container?.addEventListener('scroll', markEligibleMessagesRead, { passive: true })
    document.addEventListener('visibilitychange', markEligibleMessagesRead)
    window.addEventListener('focus', markEligibleMessagesRead)

    return () => {
      container?.removeEventListener('scroll', markEligibleMessagesRead)
      document.removeEventListener('visibilitychange', markEligibleMessagesRead)
      window.removeEventListener('focus', markEligibleMessagesRead)
    }
  }, [
    messages.length,
    isAtBottomRef,
    scrollContainerRef,
    isAtBottom,
    isScrollInitialized,
    markRead,
    readSeqOf,
    markThreadRead,
    onThreadRead,
    triggerReadCursor,
  ])
}

function isMessageVisible(container: HTMLDivElement, messageId: string): boolean {
  const element = document.getElementById(`msg-${messageId}`)
  if (!element) return false
  const messageRect = element.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  return messageRect.bottom > containerRect.top && messageRect.top < containerRect.bottom
}
