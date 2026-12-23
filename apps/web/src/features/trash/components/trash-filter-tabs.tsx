import type { TrashData } from '../api/trash.api'

const ENTITY_LABELS: Record<string, string> = {
  account: 'Accounts',
  project: 'Projects',
  deliverable: 'Deliverables',
  task: 'Tasks',
  doc: 'Docs',
  meeting: 'Meetings',
  conversation: 'Conversations',
}

interface TrashFilterTabsProps {
  data: TrashData | undefined
  activeFilter: string | null
  onFilter: (type: string | null) => void
}

export function TrashFilterTabs({ data, activeFilter, onFilter }: TrashFilterTabsProps) {
  const totalCount = data ? Object.values(data).reduce((sum, items) => sum + items.length, 0) : 0

  return (
    <div className="flex gap-1 border-b border-border pb-2 mb-4 overflow-x-auto">
      <button
        onClick={() => onFilter(null)}
        className={`px-3 py-1 text-xs rounded-md transition-colors ${
          activeFilter === null ? 'bg-accent text-surface' : 'text-muted hover:bg-warm'
        }`}
      >
        All ({totalCount})
      </button>
      {Object.entries(ENTITY_LABELS).map(([type, label]) => {
        const count = data?.[type]?.length ?? 0
        if (count === 0) return null
        return (
          <button
            key={type}
            onClick={() => onFilter(type)}
            className={`px-3 py-1 text-xs rounded-md transition-colors ${
              activeFilter === type ? 'bg-accent text-surface' : 'text-muted hover:bg-warm'
            }`}
          >
            {label} ({count})
          </button>
        )
      })}
    </div>
  )
}
