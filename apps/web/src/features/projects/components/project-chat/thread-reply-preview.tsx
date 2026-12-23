interface ThreadReplyPreviewProps {
  parentSenderName: string | null
  parentPreviewText: string | null
  onOpen: () => void
}

export function ThreadReplyPreview({
  parentSenderName,
  parentPreviewText,
  onOpen,
}: ThreadReplyPreviewProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mb-1.5 w-full max-w-xl rounded-md border border-border bg-surface/60 px-3 py-2 text-left hover:bg-surface transition-colors"
    >
      <span className="flex items-center justify-between gap-3 text-[11px] font-medium text-blue-600">
        <span>Reply in thread</span>
        <span>View thread</span>
      </span>
      {parentSenderName && (
        <span className="mt-1 block text-[11px] font-medium text-muted">{parentSenderName}</span>
      )}
      {parentPreviewText && (
        <span className="block truncate text-xs text-muted">{parentPreviewText}</span>
      )}
    </button>
  )
}
