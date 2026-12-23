import { Svg } from './doc-icons'

export type AccessFilter = 'my' | 'shared' | 'all'
export type ViewMode = 'grid' | 'table'

const ACCESS_FILTERS: { key: AccessFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'my', label: 'My Docs' },
  { key: 'shared', label: 'Shared' },
]

interface DocsListToolbarProps {
  accessFilter: AccessFilter
  searchQuery: string
  viewMode: ViewMode
  onAccessFilterChange: (value: AccessFilter) => void
  onSearchChange: (value: string) => void
  onViewModeChange: (value: ViewMode) => void
}

export function DocsListToolbar({
  accessFilter,
  searchQuery,
  viewMode,
  onAccessFilterChange,
  onSearchChange,
  onViewModeChange,
}: DocsListToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 mb-3">
      <div className="flex items-center bg-white border border-border rounded-lg p-0.5">
        {ACCESS_FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => onAccessFilterChange(f.key)}
            className={`text-xs px-2.5 py-1 rounded-md transition-colors ${accessFilter === f.key ? 'bg-warm text-ink font-medium' : 'text-muted hover:text-ink'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1.5 bg-white border border-border rounded-lg px-2.5 py-1 min-w-[200px] flex-1 max-w-sm">
        <Svg size={12} className="text-muted shrink-0">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </Svg>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search docs…"
          className="text-xs bg-transparent outline-none text-ink placeholder:text-muted w-full"
        />
        {searchQuery && (
          <button
            onClick={() => onSearchChange('')}
            className="text-muted hover:text-ink"
            title="Clear"
          >
            <Svg size={12}>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </Svg>
          </button>
        )}
      </div>

      <div className="flex items-center bg-white border border-border rounded-lg p-0.5 ml-auto">
        <button
          onClick={() => onViewModeChange('grid')}
          className={`p-1 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-warm text-ink' : 'text-muted hover:text-ink'}`}
          title="Grid view"
        >
          <Svg size={14}>
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
          </Svg>
        </button>
        <button
          onClick={() => onViewModeChange('table')}
          className={`p-1 rounded-md transition-colors ${viewMode === 'table' ? 'bg-warm text-ink' : 'text-muted hover:text-ink'}`}
          title="Table view"
        >
          <Svg size={14}>
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </Svg>
        </button>
      </div>
    </div>
  )
}
