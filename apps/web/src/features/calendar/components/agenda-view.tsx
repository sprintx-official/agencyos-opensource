import type { CalendarItem } from '../types'
import { SOURCE_LABELS, SOURCE_DOT_COLORS } from '../types'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function groupByDay(items: CalendarItem[]): { date: string; items: CalendarItem[] }[] {
  const groups: Record<string, CalendarItem[]> = {}
  for (const item of items) {
    const key = new Date(item.startTime).toISOString().slice(0, 10)
    if (!groups[key]) groups[key] = []
    groups[key].push(item)
  }
  return Object.entries(groups)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({ date, items }))
}

interface AgendaViewProps {
  items: CalendarItem[]
  onItemClick: (item: CalendarItem) => void
  onContextMenu: (e: React.MouseEvent, item: CalendarItem) => void
}

export function AgendaView({ items, onItemClick, onContextMenu }: AgendaViewProps) {
  const grouped = groupByDay(items)

  if (items.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-xl flex-1 flex items-center justify-center">
        <p className="text-sm text-muted">No items in this range</p>
      </div>
    )
  }

  return (
    <div className="bg-surface border border-border rounded-xl flex-1 overflow-y-auto">
      <div className="md:hidden divide-y divide-border">
        {grouped.map((group) => (
          <div key={group.date}>
            <div className="sticky top-0 bg-surface px-4 py-2 text-[11px] font-semibold text-muted uppercase tracking-wider z-10 border-b border-border">
              {formatDate(group.items[0].startTime)}
            </div>
            <div className="divide-y divide-border/50">
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onItemClick(item)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    onContextMenu(e, item)
                  }}
                  className={`w-full text-left px-4 py-3 hover:bg-warm/50 transition-colors ${item.isCompleted ? 'opacity-40' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-ink truncate min-w-0">{item.title}</p>
                    <span className="text-xs text-muted whitespace-nowrap shrink-0">
                      {item.isAllDay ? 'All day' : formatTime(item.startTime)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      <span className={`w-2 h-2 rounded-full ${SOURCE_DOT_COLORS[item.source]}`} />
                      {SOURCE_LABELS[item.source]}
                    </span>
                    {item.projectName && (
                      <>
                        <span aria-hidden>·</span>
                        <span className="truncate min-w-0">{item.projectName}</span>
                      </>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <table className="hidden md:table w-full">
        <thead className="sticky top-0 bg-surface z-10">
          <tr className="border-b border-border">
            <th className="text-left text-xs font-medium text-muted uppercase tracking-wider px-4 py-3">
              Date
            </th>
            <th className="text-left text-xs font-medium text-muted uppercase tracking-wider px-4 py-3">
              Time
            </th>
            <th className="text-left text-xs font-medium text-muted uppercase tracking-wider px-4 py-3">
              Title
            </th>
            <th className="text-left text-xs font-medium text-muted uppercase tracking-wider px-4 py-3">
              Type
            </th>
            <th className="text-left text-xs font-medium text-muted uppercase tracking-wider px-4 py-3">
              Project
            </th>
            <th className="text-left text-xs font-medium text-muted uppercase tracking-wider px-4 py-3">
              Assigned
            </th>
          </tr>
        </thead>
        <tbody>
          {grouped.map((group) =>
            group.items.map((item, idx) => (
              <tr
                key={item.id}
                onClick={() => onItemClick(item)}
                className={`border-b border-border/50 hover:bg-warm/50 transition-colors cursor-pointer ${item.isCompleted ? 'opacity-40' : ''}`}
                onContextMenu={(e) => {
                  e.preventDefault()
                  onContextMenu(e, item)
                }}
              >
                <td className="px-4 py-2.5 text-sm text-ink whitespace-nowrap">
                  {idx === 0 ? formatDate(item.startTime) : ''}
                </td>
                <td className="px-4 py-2.5 text-sm text-muted whitespace-nowrap">
                  {item.isAllDay ? 'All day' : formatTime(item.startTime)}
                  {item.endTime && !item.isAllDay ? ` - ${formatTime(item.endTime)}` : ''}
                </td>
                <td className="px-4 py-2.5 text-sm text-ink font-medium">{item.title}</td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5 text-xs">
                    <span className={`w-2 h-2 rounded-full ${SOURCE_DOT_COLORS[item.source]}`} />
                    {SOURCE_LABELS[item.source]}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-sm text-muted">{item.projectName || '-'}</td>
                <td className="px-4 py-2.5 text-sm text-muted">
                  {item.assignedTo
                    ? `${item.assignedTo.firstName} ${item.assignedTo.lastName}`
                    : '-'}
                </td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </div>
  )
}
