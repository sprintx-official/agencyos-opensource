export type ConversationFilter = 'all' | 'unread' | 'mentions' | 'pinned'

interface Props {
  value: ConversationFilter
  onChange: (next: ConversationFilter) => void
  unreadCount: number
  mentionsCount: number
  pinnedCount: number
}

const PILLS: Array<{ key: ConversationFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'mentions', label: 'Mentions' },
  { key: 'pinned', label: 'Pinned' },
]

export function SidebarFilterPills({
  value,
  onChange,
  unreadCount,
  mentionsCount,
  pinnedCount,
}: Props) {
  const counts: Record<ConversationFilter, number | undefined> = {
    all: undefined,
    unread: unreadCount,
    mentions: mentionsCount,
    pinned: pinnedCount,
  }
  return (
    <div className="flex items-center gap-1">
      {PILLS.map((p) => {
        const active = value === p.key
        const count = counts[p.key]
        return (
          <button
            key={p.key}
            type="button"
            onClick={() => onChange(p.key)}
            className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
              active ? 'bg-ink text-surface' : 'text-muted hover:bg-warm'
            }`}
          >
            {p.label}
            {count !== undefined && count > 0 && (
              <span className={`ml-1 ${active ? 'text-surface/70' : 'text-muted/70'}`}>
                {count > 9 ? '9+' : count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
