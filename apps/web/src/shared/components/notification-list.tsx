import { BellRing, ClipboardCheck, ListTodo, MessageCircle, type LucideIcon } from 'lucide-react'
import type { ChatNotification } from '@/shared/lib/chat-store'
import { notificationCategory, type NotificationCategory } from '@/shared/lib/notification-category'
import { UserAvatar } from './user-avatar'

export interface NotificationListProps {
  notifications: ChatNotification[]
  onSelect: (notification: ChatNotification) => void
  onGrant: (notification: ChatNotification) => void
  onDismiss: (notification: ChatNotification) => void
  emptyMessage?: string
  isLoading?: boolean
  isError?: boolean
  hasMore?: boolean
  isLoadingMore?: boolean
  isLoadMoreError?: boolean
  onLoadMore?: () => void
  onRetry?: () => void
}

const categoryIcons: Record<NotificationCategory, LucideIcon> = {
  Conversations: MessageCircle,
  Work: ListTodo,
  Reminders: BellRing,
  'Requests & approvals': ClipboardCheck,
}

function formatTimeAgo(dateStr: string) {
  const diffMs = Date.now() - new Date(dateStr).getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  return `${Math.floor(diffHr / 24)}d ago`
}

function notificationText(notification: ChatNotification) {
  const sender = notification.message?.sender
    ? `${notification.message.sender.firstName} ${notification.message.sender.lastName}`
    : 'Someone'
  const project = notification.conversation?.project?.name || 'a project'
  if (notification.type === 'MENTION') return `${sender} mentioned you in ${project}`
  if (notification.type === 'THREAD_REPLY') {
    return `${sender} replied in a thread in ${project}`
  }
  if (notification.type === 'DOC_ACCESS_REQUEST') {
    return `${sender} requested access to a doc`
  }
  if (notification.type === 'ATTENDANCE_CHECKOUT_MISSED') {
    return notification.title || 'You forgot to check out'
  }
  if (notification.title) return notification.title
  return `${sender} sent a notification`
}

function NotificationRow({
  notification,
  onSelect,
  onGrant,
  onDismiss,
}: {
  notification: ChatNotification
  onSelect: NotificationListProps['onSelect']
  onGrant: NotificationListProps['onGrant']
  onDismiss: NotificationListProps['onDismiss']
}) {
  const sender = notification.message?.sender
  const senderName = sender ? `${sender.firstName} ${sender.lastName}` : 'Unknown'
  const category = notificationCategory(notification.type)
  const CategoryIcon = categoryIcons[category]

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(notification)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect(notification)
        }
      }}
      className={`flex w-full cursor-pointer items-start gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-warm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
        !notification.isRead ? 'bg-blue-50/50' : ''
      }`}
    >
      <UserAvatar
        name={senderName}
        src={sender?.avatarUrl}
        userId={sender?.id}
        size="sm"
        className="mt-0.5"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-relaxed text-ink">{notificationText(notification)}</p>
        {notification.message?.content && (
          <p className="mt-0.5 truncate text-[13px] leading-5 text-muted">
            &quot;{notification.message.content.slice(0, 60)}
            {notification.message.content.length > 60 ? '...' : ''}&quot;
          </p>
        )}
        {!notification.message?.content && notification.body && (
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-5 text-muted">
            {notification.body}
          </p>
        )}
        <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <CategoryIcon className="h-3 w-3" aria-hidden="true" />
            {category}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatTimeAgo(notification.createdAt)}</span>
        </div>
        {notification.type === 'DOC_ACCESS_REQUEST' && (
          <div className="mt-2 flex gap-2">
            <button
              data-manage=""
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onGrant(notification)
              }}
              className="rounded bg-ink px-2 py-1 text-sm text-white hover:bg-ink/90"
            >
              Grant view
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onDismiss(notification)
              }}
              className="rounded px-2 py-1 text-sm text-muted hover:bg-surface"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
      {!notification.isRead && (
        <span className="mt-2 h-2 w-2 flex-shrink-0 rounded-full bg-blue-500" />
      )}
    </div>
  )
}

export function NotificationList({
  notifications,
  emptyMessage = 'No notifications yet',
  isLoading = false,
  isError = false,
  hasMore = false,
  isLoadingMore = false,
  isLoadMoreError = false,
  onLoadMore,
  onRetry,
  ...handlers
}: NotificationListProps) {
  if (notifications.length === 0) {
    if (isLoading) {
      return (
        <div role="status" className="py-8 text-center text-sm text-muted">
          Loading…
        </div>
      )
    }
    if (isError) {
      return (
        <div className="flex flex-col items-center gap-2 py-8 text-sm text-muted">
          <span>Could not load notifications</span>
          <button type="button" onClick={onRetry} className="text-blue-600 hover:text-blue-800">
            Retry
          </button>
        </div>
      )
    }
    return <div className="py-8 text-center text-sm text-muted">{emptyMessage}</div>
  }

  const showFooter = hasMore || isLoadingMore || isLoadMoreError

  return (
    <>
      {notifications.map((notification) => (
        <NotificationRow key={notification.id} notification={notification} {...handlers} />
      ))}
      {showFooter && (
        <div className="flex justify-center border-t border-border px-4 py-3">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="rounded px-2 py-1 text-sm font-medium text-blue-600 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-wait disabled:text-muted"
          >
            {isLoadingMore ? 'Loading…' : isLoadMoreError ? 'Retry' : 'Load more'}
          </button>
        </div>
      )}
    </>
  )
}
