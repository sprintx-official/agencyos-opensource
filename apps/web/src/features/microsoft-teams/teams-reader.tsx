import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import type { ConversationInfo } from '@agencyos/types'
import { fetchActiveStaff, fetchTeamsMessages } from './api'
import { useAuthStore } from '@/shared/lib/auth'
import { getSenderKey, isSameDay } from '@/features/conversations/types'
import { MessageBubble } from '@/features/conversations/components/message-bubble'
import { MessageThreadHeader } from '@/features/conversations/components/message-thread-header'
import { MessageDateDivider } from '@/features/conversations/components/message-date-divider'
import { ConversationContextMenu } from '@/features/conversations/components/conversation-context-menu'
import { copyMessage } from '@/features/conversations/lib/copy-message'
import { mergeTeamsPages, teamsDisplayMessage, type TeamsStaff } from './teams-presentation'

export function TeamsReader({
  conversation,
  onBack,
  headerActions,
}: {
  conversation: ConversationInfo
  onBack?: () => void
  headerActions?: ReactNode
}) {
  const userId = useAuthStore((state) => state.user?.id)
  const scrollRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const initialScroll = useRef(false)
  const prepend = useRef<{ height: number; top: number } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; content: string } | null>(null)
  const messages = useInfiniteQuery({
    queryKey: ['microsoft-teams', 'messages', userId, conversation.teamsChatId],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchTeamsMessages(conversation.teamsChatId ?? '', pageParam),
    getNextPageParam: (page, _pages, pageParam) =>
      pageParam < page.totalPages ? pageParam + 1 : undefined,
    refetchInterval: 15000,
  })
  const staff = useQuery<TeamsStaff[]>({
    queryKey: ['microsoft-teams', 'staff', userId],
    queryFn: fetchActiveStaff,
    staleTime: 300000,
  })
  const rows = mergeTeamsPages(messages.data?.pages ?? [])
  const display = rows.map((message) =>
    teamsDisplayMessage(message, conversation, staff.data ?? []),
  )
  useLayoutEffect(() => {
    if (!messages.data || !scrollRef.current) return
    if (prepend.current) {
      scrollRef.current.scrollTop =
        prepend.current.top + scrollRef.current.scrollHeight - prepend.current.height
      prepend.current = null
    } else if (!initialScroll.current) {
      bottomRef.current?.scrollIntoView()
      initialScroll.current = true
    }
  }, [messages.data])
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = messages
  useEffect(() => {
    const sentinel = topRef.current
    const container = scrollRef.current
    if (!sentinel || !container || !hasNextPage || isFetching || isFetchNextPageError) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          prepend.current = { height: container.scrollHeight, top: container.scrollTop }
          void fetchNextPage().then((result) => {
            if (result.isError) prepend.current = null
          })
        }
      },
      { root: container },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])
  return (
    <div className="flex flex-col h-full min-h-0">
      <MessageThreadHeader
        conv={conversation}
        missingFileCount={0}
        readOnly
        onBack={onBack}
        actions={headerActions}
      />
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4 space-y-1"
        style={{ background: '#FAFAF8' }}
      >
        <div ref={topRef} className="h-1" />
        {messages.isFetchingNextPage && (
          <p className="text-center text-xs text-muted py-3">Loading older messages…</p>
        )}
        {messages.isPending && <p className="text-sm text-muted">Loading messages…</p>}
        {messages.isError && (
          <p role="alert" className="text-sm text-red-600">
            Could not load Teams messages.{' '}
            <button
              className="underline"
              onClick={() => void (isFetchNextPageError ? fetchNextPage() : messages.refetch())}
            >
              Retry
            </button>
          </p>
        )}
        {messages.data && !rows.length && (
          <p className="text-sm text-muted text-center py-16">
            No imported messages yet. The chat may still be syncing.
          </p>
        )}
        {display.map((message, index) => {
          const previous = display[index - 1]
          const next = display[index + 1]
          const dateChanged = !previous || !isSameDay(previous.sentAt, message.sentAt)
          const first = dateChanged || getSenderKey(previous) !== getSenderKey(message)
          const last =
            !next ||
            !isSameDay(message.sentAt, next.sentAt) ||
            getSenderKey(message) !== getSenderKey(next)
          return (
            <Fragment key={message.id}>
              {dateChanged && <MessageDateDivider date={message.sentAt} />}
              <div
                data-message-id={message.id}
                className={first ? 'pt-3' : ''}
                onContextMenu={(event) => {
                  event.preventDefault()
                  setMenu({
                    x: Math.min(event.clientX, window.innerWidth - 180),
                    y: Math.min(event.clientY, window.innerHeight - 100),
                    content: message.content ?? '',
                  })
                }}
              >
                <MessageBubble msg={message} showAvatar={last} showSenderName={first} />
                {rows[index].hasAttachments && !rows[index].deleted && (
                  <p className="text-[11px] text-muted px-10 py-1">
                    Attachments available in Teams
                  </p>
                )}
              </div>
            </Fragment>
          )
        })}
        <div ref={bottomRef} />
      </div>
      <p className="border-t border-border bg-white px-6 py-3 text-xs text-muted">
        Read-only copy · Replies and attachments are available in Teams.
      </p>
      {menu && (
        <ConversationContextMenu
          position={menu}
          items={[
            { label: 'Copy message', onClick: () => void copyMessage(menu.content) },
            ...(conversation.teamsWebUrl
              ? [
                  {
                    label: 'Open in Teams',
                    onClick: () => {
                      window.open(conversation.teamsWebUrl!, '_blank', 'noopener,noreferrer')
                    },
                  },
                ]
              : []),
          ]}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )
}
