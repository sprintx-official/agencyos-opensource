import { UserAvatar } from '@/shared/components/user-avatar'
import type { ActivityEntry } from '../api'
import { entityStyles } from '../entity-styles'

const DAY_MS = 86400000

function getDateLabel(dateStr: string): string {
  const date = new Date(dateStr)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const entryDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diff = today.getTime() - entryDate.getTime()

  if (diff < DAY_MS && diff >= 0) return 'Today'
  if (diff >= DAY_MS && diff < DAY_MS * 2) return 'Yesterday'
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

function groupByDate(entries: ActivityEntry[]): Map<string, ActivityEntry[]> {
  const groups = new Map<string, ActivityEntry[]>()
  for (const entry of entries) {
    const label = getDateLabel(entry.createdAt)
    if (!groups.has(label)) groups.set(label, [])
    groups.get(label)!.push(entry)
  }
  return groups
}

interface Props {
  entries: ActivityEntry[]
  isLoading: boolean
  hasNextPage: boolean
  isFetchingNextPage: boolean
  onLoadMore: () => void
}

export function ActivityTimeline({
  entries,
  isLoading,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: Props) {
  if (isLoading) {
    return <div className="text-center py-16 text-muted text-sm">Loading activity...</div>
  }
  if (entries.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-muted text-sm">No activity found</p>
      </div>
    )
  }

  const grouped = groupByDate(entries)

  return (
    <div className="space-y-6">
      {Array.from(grouped.entries()).map(([dateLabel, group]) => (
        <div key={dateLabel}>
          <div className="flex items-center gap-3 mb-3">
            <span className="text-xs font-semibold text-ink uppercase tracking-wider">
              {dateLabel}
            </span>
            <div className="flex-1 border-t border-border" />
          </div>

          <div className="relative ml-4">
            <div className="absolute left-1.5 top-2 bottom-2 w-px bg-border" />

            <div className="space-y-0">
              {group.map((entry) => {
                const userName = entry.user
                  ? `${entry.user.firstName} ${entry.user.lastName}`
                  : 'System'
                const style = entityStyles[entry.entityType]

                return (
                  <div key={entry.id} className="relative flex items-start gap-3 py-2 pl-6">
                    <div
                      className={`absolute left-0 top-3.5 w-3 h-3 rounded-full border-2 border-white ${style?.dot ?? 'bg-gray-400'}`}
                    />
                    <UserAvatar
                      name={userName}
                      src={entry.user?.avatarUrl}
                      userId={entry.user?.id}
                      size="sm"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-ink leading-snug">{entry.description}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {style && (
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium ${style.bg} ${style.text}`}
                          >
                            {style.label}
                          </span>
                        )}
                        <span className="text-xs text-muted">{formatTime(entry.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ))}

      {hasNextPage && (
        <div className="text-center pt-2 pb-4">
          <button
            onClick={onLoadMore}
            disabled={isFetchingNextPage}
            className="bg-ink text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-ink/90 transition-colors disabled:opacity-50"
          >
            {isFetchingNextPage ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}
    </div>
  )
}
