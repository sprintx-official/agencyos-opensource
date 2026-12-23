export interface MentionRow {
  notificationId: string
  conversationId: string
  conversationTitle: string
  snippet: string
  senderName: string
  createdAt: string
}

interface Props {
  rows: MentionRow[]
  onSelect: (conversationId: string) => void
}

export function MentionsSection({ rows, onSelect }: Props) {
  if (rows.length === 0) return null
  return (
    <div className="pt-1 pb-2 border-b border-border">
      <div className="px-3 pt-1 pb-0.5 text-[10px] uppercase tracking-wider font-semibold text-muted">
        Mentions
      </div>
      {rows.slice(0, 8).map((r) => (
        <button
          key={r.notificationId}
          type="button"
          onClick={() => onSelect(r.conversationId)}
          className="w-full text-left px-3 py-1.5 hover:bg-warm/50 transition-colors flex items-baseline gap-2"
        >
          <span className="text-[12px] text-ink truncate flex-1">
            <span className="font-medium">{r.senderName}</span>
            <span className="text-muted"> in </span>
            <span className="font-medium">{r.conversationTitle}</span>
          </span>
          <span className="text-[10px] text-muted shrink-0">
            {new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </button>
      ))}
    </div>
  )
}
