interface MessageErrorPillProps {
  messageId: string
  onRetry?: (messageId: string) => void
  onDiscard?: (messageId: string) => void
}

export function MessageErrorPill({ messageId, onRetry, onDiscard }: MessageErrorPillProps) {
  return (
    <div className="flex items-center gap-2 mt-1.5 text-[11px]">
      <span className="inline-flex items-center gap-1 text-red-600">
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v2m0 4h.01M5 19h14a2 2 0 001.84-2.75L13.74 4a2 2 0 00-3.48 0L3.16 16.25A2 2 0 005 19z"
          />
        </svg>
        Failed to send
      </span>
      <button
        type="button"
        onClick={() => onRetry?.(messageId)}
        className="px-2 py-0.5 rounded-md text-red-700 hover:bg-red-100 transition-colors font-medium"
      >
        Retry
      </button>
      <button
        type="button"
        onClick={() => onDiscard?.(messageId)}
        className="px-2 py-0.5 rounded-md text-muted hover:text-ink transition-colors"
      >
        Discard
      </button>
    </div>
  )
}
