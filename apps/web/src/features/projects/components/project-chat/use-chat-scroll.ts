import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/shared/lib/api'
import { toast } from 'sonner'
import { useChatStore, type ChatMessage } from '@/shared/lib/chat-store'

interface UseChatScrollInput {
  conversationId: string
  messages: ChatMessage[]
  messagesUrl: string
  isLoading: boolean
  hasMore: boolean
  setHasMore: (hasMore: boolean) => void
  isChatViewActive: boolean
}

export function useChatScroll({
  conversationId,
  messages,
  messagesUrl,
  isLoading,
  hasMore,
  setHasMore,
  isChatViewActive,
}: UseChatScrollInput) {
  const [loadingMore, setLoadingMore] = useState(false)
  const [showScrollButton, setShowScrollButton] = useState(false)
  const [newMessageCount, setNewMessageCount] = useState(0)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const unreadDividerEl = useRef<HTMLDivElement | null>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const isAtBottomRef = useRef(false)
  const [isAtBottom, setIsAtBottom] = useState(false)
  const [isScrollInitialized, setIsScrollInitialized] = useState(false)
  const initialLoadRef = useRef(true)
  const hasUnreadDividerRef = useRef(false)
  const loadingMoreRef = useRef(false)
  const latestMessageId = messages[messages.length - 1]?.id

  useEffect(() => {
    initialLoadRef.current = true
    hasUnreadDividerRef.current = false
    isAtBottomRef.current = false
    setIsAtBottom(false)
    setIsScrollInitialized(false)
  }, [conversationId, isChatViewActive])

  useEffect(() => {
    if (!isChatViewActive || isLoading || messages.length === 0 || !initialLoadRef.current) return
    const frame = requestAnimationFrame(() => {
      const container = scrollContainerRef.current
      const end = messagesEndRef.current
      if (!container || !end) return
      hasUnreadDividerRef.current = false
      container.scrollTop = container.scrollHeight
      const atBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 50
      isAtBottomRef.current = atBottom
      setIsAtBottom(atBottom)
      setIsScrollInitialized(true)
      initialLoadRef.current = false
    })
    return () => cancelAnimationFrame(frame)
  }, [isChatViewActive, isLoading, messages.length, latestMessageId])

  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container) return
    const onAssetSettle = (e: Event) => {
      if (hasUnreadDividerRef.current) return
      const target = e.target as HTMLElement | null
      if (!target || (target.tagName !== 'IMG' && target.tagName !== 'VIDEO')) return
      if (isAtBottomRef.current) {
        container.scrollTop = container.scrollHeight
      }
    }
    container.addEventListener('load', onAssetSettle, true)
    container.addEventListener('error', onAssetSettle, true)
    return () => {
      container.removeEventListener('load', onAssetSettle, true)
      container.removeEventListener('error', onAssetSettle, true)
    }
  }, [])

  useEffect(() => {
    const container = scrollContainerRef.current
    if (!container) return
    let prevHeight = container.clientHeight
    const observer = new ResizeObserver(() => {
      const height = container.clientHeight
      if (height < prevHeight && isAtBottomRef.current) {
        container.scrollTop = container.scrollHeight
      }
      prevHeight = height
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [conversationId, isChatViewActive])

  useEffect(() => {
    if (initialLoadRef.current) return
    if (isAtBottomRef.current) {
      scrollContainerRef.current?.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: 'smooth',
      })
    } else {
      setShowScrollButton(true)
      setNewMessageCount((c) => c + 1)
    }
    const container = scrollContainerRef.current
    const atBottom = container
      ? container.scrollHeight - container.scrollTop - container.clientHeight < 50
      : false
    isAtBottomRef.current = atBottom
    setIsAtBottom(atBottom)
  }, [latestMessageId])

  const loadOlderMessages = useCallback(async () => {
    const currentMessages = useChatStore.getState().messages
    if (!currentMessages.length || !hasMore || loadingMoreRef.current) return
    loadingMoreRef.current = true
    setLoadingMore(true)

    const container = scrollContainerRef.current
    const prevScrollHeight = container?.scrollHeight || 0

    try {
      const oldest = currentMessages[0]
      const res = await api.get(messagesUrl, {
        params: { cursor: oldest.sentAt, cursorId: oldest.id },
      })
      useChatStore.getState().prependMessages(res.data.data)
      setHasMore(res.data.hasMore)

      requestAnimationFrame(() => {
        if (container) {
          container.scrollTop = container.scrollHeight - prevScrollHeight
        }
      })
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status
      toast.error(
        status === 403
          ? 'You no longer have access to this conversation'
          : 'Could not load older messages',
      )
    } finally {
      loadingMoreRef.current = false
      setLoadingMore(false)
    }
  }, [messagesUrl, hasMore, setHasMore])

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current
    if (!container) return
    const { scrollTop, scrollHeight, clientHeight } = container
    const atBottom = scrollHeight - scrollTop - clientHeight < 50
    isAtBottomRef.current = atBottom
    setIsAtBottom(atBottom)

    if (atBottom) {
      setShowScrollButton(false)
      setNewMessageCount(0)
    }

    if (scrollTop < 50 && hasMore && !loadingMoreRef.current) {
      loadOlderMessages()
    }
  }, [hasMore, loadOlderMessages])

  const scrollToBottom = useCallback(() => {
    const container = scrollContainerRef.current
    container?.scrollTo({ top: container.scrollHeight, behavior: 'smooth' })
  }, [])

  return {
    loadingMore,
    showScrollButton,
    setShowScrollButton,
    newMessageCount,
    setNewMessageCount,
    messagesEndRef,
    unreadDividerEl,
    scrollContainerRef,
    isAtBottomRef,
    isAtBottom,
    isScrollInitialized,
    handleScroll,
    loadOlderMessages,
    scrollToBottom,
  }
}
