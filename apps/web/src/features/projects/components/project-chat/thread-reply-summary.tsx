import { ChevronRight } from 'lucide-react'
import { UserAvatar } from '@/shared/components/user-avatar'
import type { LatestThreadReplyPreview } from '@/shared/lib/chat-store'
import { formatThreadReplyTimestamp } from './thread-reply-timestamp'

interface ThreadReplySummaryProps {
  replyCount: number
  unreadCount: number
  latestReply?: LatestThreadReplyPreview | null
  fallbackReplyAt?: string | null
  onOpen: () => void
  now?: Date
}

export function ThreadReplySummary({
  replyCount,
  unreadCount,
  latestReply,
  fallbackReplyAt,
  onOpen,
  now,
}: ThreadReplySummaryProps) {
  const sender = latestReply?.sender
  const senderName = sender
    ? [sender.firstName, sender.lastName].filter(Boolean).join(' ') || 'Unknown'
    : ''
  const replyAt = latestReply?.sentAt ?? fallbackReplyAt
  const timestamp = replyAt ? formatThreadReplyTimestamp(replyCount, replyAt, now) : ''
  const visibleCount = unreadCount > 0 ? unreadCount : replyCount
  const label = `${visibleCount}${unreadCount > 0 ? ' new' : ''} ${
    visibleCount === 1 ? 'reply' : 'replies'
  }`

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`group/thread relative z-10 mt-1 -ml-1 flex min-h-9 w-full max-w-xl cursor-pointer items-center gap-2 rounded-md border border-transparent bg-transparent px-2 py-1 text-left text-xs transition-[background-color,border-color] hover:border-border hover:bg-white focus-visible:border-border focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
        unreadCount > 0 ? 'font-semibold text-blue-600' : 'text-ink/80'
      }`}
    >
      {sender && (
        <UserAvatar
          name={senderName}
          src={sender.avatarUrl}
          size="xs"
          className="h-5 w-5 rounded-lg text-[7px]"
          title={senderName}
        />
      )}
      {unreadCount > 0 && <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />}
      <span>{label}</span>
      {timestamp && (
        <span className="font-normal text-muted/75 group-hover/thread:hidden group-focus-visible/thread:hidden">
          {timestamp}
        </span>
      )}
      <span className="hidden font-normal text-muted group-hover/thread:inline group-focus-visible/thread:inline">
        View thread
      </span>
      <ChevronRight
        aria-hidden="true"
        className="ml-auto h-3.5 w-3.5 text-muted opacity-0 transition-opacity group-hover/thread:opacity-100 group-focus-visible/thread:opacity-100"
      />
    </button>
  )
}
