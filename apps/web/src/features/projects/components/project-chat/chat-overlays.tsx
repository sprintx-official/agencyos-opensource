import { useEffect, useState, useCallback } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { useChatStore, type ChatMessage as ChatMessageType } from '@/shared/lib/chat-store'

export function DragOverlay() {
  return (
    <div className="absolute inset-0 z-40 bg-blue-50/80 border-2 border-dashed border-blue-400 rounded-xl flex items-center justify-center">
      <div className="text-center">
        <svg
          className="w-10 h-10 text-blue-500 mx-auto mb-2"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
          />
        </svg>
        <p className="text-sm font-medium text-blue-700">Drop files to upload</p>
      </div>
    </div>
  )
}

export function ScrollToBottomButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <div className="flex justify-center -mt-2 mb-1">
      <button
        onClick={onClick}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-ink text-white text-xs font-medium rounded-full shadow-md hover:bg-ink/90 transition-colors"
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 14l-7 7m0 0l-7-7m7 7V3"
          />
        </svg>
        {count > 0 ? `${count} new message${count > 1 ? 's' : ''}` : 'Scroll to bottom'}
      </button>
    </div>
  )
}

export function UnreadThreadBanner({
  replyCount,
  threadCount,
  onClick,
}: {
  replyCount: number
  threadCount: number
  onClick: () => void
}) {
  if (replyCount === 0) return null
  const replies = `${replyCount} unread ${replyCount === 1 ? 'reply' : 'replies'}`
  const threads = `${threadCount} ${threadCount === 1 ? 'thread' : 'threads'}`

  return (
    <div className="flex justify-center border-b border-border bg-blue-50/70 px-3 py-2">
      <button
        type="button"
        onClick={onClick}
        className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-blue-700 shadow-sm ring-1 ring-blue-200 hover:bg-blue-50"
      >
        {replies} in {threads}
      </button>
    </div>
  )
}

function hasMentionBelow(
  messages: ChatMessageType[],
  scrollContainerRef: React.RefObject<HTMLDivElement | null>,
  currentUserId: string | undefined,
): boolean {
  const container = scrollContainerRef.current
  if (!container) return false
  const containerBottom = container.scrollTop + container.clientHeight
  return messages.some((m) => {
    const el = document.getElementById(`msg-${m.id}`)
    if (!el) return false
    return (
      el.offsetTop > containerBottom &&
      Array.isArray(m.metadata?.mentions?.userIds) &&
      (m.metadata.mentions.userIds as string[]).includes(currentUserId ?? '')
    )
  })
}

interface MentionJumpPillProps {
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
  isAtBottomRef: React.RefObject<boolean>
}

export function MentionJumpPill({ scrollContainerRef, isAtBottomRef }: MentionJumpPillProps) {
  const [visible, setVisible] = useState(false)
  const messages = useChatStore((s) => s.messages)
  const userId = useAuthStore((s) => s.user?.id)

  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container) return

    function recompute() {
      if (isAtBottomRef.current) {
        setVisible(false)
        return
      }
      setVisible(hasMentionBelow(messages, scrollContainerRef, userId))
    }

    recompute()
    container.addEventListener('scroll', recompute, { passive: true })
    return () => container.removeEventListener('scroll', recompute)
  }, [messages, userId, scrollContainerRef, isAtBottomRef])

  const scrollToFirst = useCallback(() => {
    const container = scrollContainerRef.current
    if (!container) return
    const containerBottom = container.scrollTop + container.clientHeight
    const target = useChatStore.getState().messages.find((m) => {
      const el = document.getElementById(`msg-${m.id}`)
      if (!el) return false
      return (
        el.offsetTop > containerBottom &&
        Array.isArray(m.metadata?.mentions?.userIds) &&
        (m.metadata.mentions.userIds as string[]).includes(useAuthStore.getState().user?.id ?? '')
      )
    })
    if (target) {
      document
        .getElementById(`msg-${target.id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [scrollContainerRef])

  if (!visible) return null

  return (
    <button
      type="button"
      onClick={scrollToFirst}
      className="absolute right-6 bottom-20 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-medium shadow-sm hover:bg-amber-200 transition-colors"
    >
      <span>↓ Mentioned you</span>
    </button>
  )
}
