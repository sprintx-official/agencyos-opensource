import type { QuotedMessage } from '@/shared/lib/chat-store-types'
import { quotePreviewText, quoteSenderName } from './quoted-message-preview'

interface QuotedMessageCardProps {
  quoted: QuotedMessage
  currentUserId?: string
  onJumpTo?: (messageId: string) => void
}

export function QuotedMessageCard({ quoted, currentUserId, onJumpTo }: QuotedMessageCardProps) {
  const senderName = quoteSenderName(quoted, currentUserId)
  const isDeleted = !!quoted.deletedAt
  const jump = onJumpTo && !isDeleted ? () => onJumpTo(quoted.id) : undefined

  return (
    <button
      type="button"
      onClick={jump}
      disabled={!jump}
      aria-label={jump ? `Jump to quoted message from ${senderName}` : undefined}
      className={`mb-1 flex w-full max-w-xl items-stretch gap-2 rounded-md border border-border/60 bg-surface/60 text-left transition-colors ${
        jump ? 'hover:bg-surface cursor-pointer' : 'cursor-default'
      }`}
    >
      <span className="w-0.5 shrink-0 rounded-l-md bg-accent/60" aria-hidden />
      <span className="min-w-0 flex-1 py-1 pr-2">
        <span className="block text-[11px] font-semibold text-ink/80">{senderName}</span>
        <span
          className={`block truncate text-[12px] ${isDeleted ? 'italic text-muted/70' : 'text-muted'}`}
        >
          {quotePreviewText(quoted)}
        </span>
      </span>
    </button>
  )
}
