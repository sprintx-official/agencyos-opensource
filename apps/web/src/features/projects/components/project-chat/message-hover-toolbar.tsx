import { Sparkles } from 'lucide-react'
import { QUICK_REACTIONS } from './quick-reactions'

interface MessageHoverToolbarProps {
  messageId: string
  isPinned?: boolean
  isOwn: boolean
  canDelete: boolean
  onReply: (id: string) => void
  onQuote: (id: string) => void
  onToggleReaction: (id: string, emoji: string) => void
  onToggleEmojiPicker: (anchor: HTMLElement) => void
  onPin?: (id: string, pin: boolean) => void
  onEdit: () => void
  onDelete: (id: string) => void
  onVerifyGhazi?: () => void
}

export function MessageHoverToolbar({
  messageId,
  isPinned,
  isOwn,
  canDelete,
  onReply,
  onQuote,
  onToggleReaction,
  onToggleEmojiPicker,
  onPin,
  onEdit,
  onDelete,
  onVerifyGhazi,
}: MessageHoverToolbarProps) {
  return (
    <div className="absolute -top-3 right-4 z-10 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto transition-opacity duration-150 bg-white border border-border rounded-lg shadow-sm flex items-center">
      {QUICK_REACTIONS.map((reaction) => (
        <button
          key={reaction.emoji}
          type="button"
          onClick={() => onToggleReaction(messageId, reaction.emoji)}
          className="px-1.5 py-1 text-base leading-none first:rounded-l-lg hover:bg-surface transition-colors"
          title={reaction.label}
        >
          {reaction.emoji}
        </button>
      ))}
      <span className="mx-0.5 h-4 w-px self-center bg-border" aria-hidden />
      <button
        data-manage="conversations"
        type="button"
        onClick={(e) => onToggleEmojiPicker(e.currentTarget)}
        className="p-1.5 text-muted hover:text-ink hover:bg-surface transition-colors"
        title="Add reaction"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => onReply(messageId)}
        className="p-1.5 text-muted hover:text-ink hover:bg-surface transition-colors"
        title="Reply in thread"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
          />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => onQuote(messageId)}
        className="p-1.5 text-muted hover:text-ink hover:bg-surface transition-colors"
        title="Quote in reply"
      >
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
          <path d="M7.17 6A5.17 5.17 0 002 11.17 5.17 5.17 0 007.17 16.34c.3 0 .58-.03.86-.08-.6 1.2-1.72 2.1-3.1 2.5a.75.75 0 00.42 1.44c3.5-1.02 5.9-4.2 5.9-8.06V11.17A5.17 5.17 0 007.17 6zm11 0A5.17 5.17 0 0013 11.17a5.17 5.17 0 005.17 5.17c.3 0 .58-.03.86-.08-.6 1.2-1.72 2.1-3.1 2.5a.75.75 0 00.42 1.44c3.5-1.02 5.9-4.2 5.9-8.06V11.17A5.17 5.17 0 0018.17 6z" />
        </svg>
      </button>
      {onVerifyGhazi && (
        <button
          type="button"
          onClick={onVerifyGhazi}
          className="p-1.5 text-muted hover:text-ink hover:bg-surface transition-colors"
          title="Verify with Ghazi"
        >
          <Sparkles className="w-4 h-4" strokeWidth={1.5} />
        </button>
      )}
      {onPin && (
        <button
          data-manage="conversations"
          type="button"
          onClick={() => onPin(messageId, !isPinned)}
          className="p-1.5 text-muted hover:text-ink hover:bg-surface transition-colors"
          title={isPinned ? 'Unpin message' : 'Pin message'}
        >
          <svg
            className="w-4 h-4"
            fill={isPinned ? 'currentColor' : 'none'}
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"
            />
          </svg>
        </button>
      )}
      {isOwn && (
        <button
          data-manage="conversations"
          type="button"
          onClick={onEdit}
          className="p-1.5 text-muted hover:text-ink hover:bg-surface transition-colors"
          title="Edit message"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
            />
          </svg>
        </button>
      )}
      {canDelete && (
        <button
          data-manage="conversations"
          type="button"
          onClick={() => onDelete(messageId)}
          className="p-1.5 text-muted hover:text-red-600 hover:bg-red-50 rounded-r-lg transition-colors"
          title="Delete message"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        </button>
      )}
    </div>
  )
}
