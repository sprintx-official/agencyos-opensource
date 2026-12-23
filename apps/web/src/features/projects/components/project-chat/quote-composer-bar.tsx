import { UserAvatar } from '@/shared/components/user-avatar'
import type { QuotedMessage } from '@/shared/lib/chat-store-types'
import { quotePreviewText, quoteSenderName } from './quoted-message-preview'

interface QuoteComposerBarProps {
  quoted: QuotedMessage
  currentUserId?: string
  onCancel: () => void
}

export function QuoteComposerBar({ quoted, currentUserId, onCancel }: QuoteComposerBarProps) {
  const senderName = quoteSenderName(quoted, currentUserId)
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border/60">
      <svg
        className="w-4 h-4 shrink-0 text-muted"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
        />
      </svg>
      {quoted.sender && (
        <UserAvatar
          name={senderName}
          src={quoted.sender.avatarUrl}
          userId={quoted.sender.id}
          size="sm"
          className="w-5 h-5 shrink-0"
        />
      )}
      <p className="min-w-0 flex-1 truncate text-[13px] text-muted">
        <span className="font-semibold text-ink">{senderName}</span>{' '}
        <span className="text-muted">{quotePreviewText(quoted)}</span>
      </p>
      <button
        type="button"
        onClick={onCancel}
        aria-label="Cancel quote"
        className="shrink-0 rounded-full p-1 text-muted hover:text-ink hover:bg-surface transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  )
}
