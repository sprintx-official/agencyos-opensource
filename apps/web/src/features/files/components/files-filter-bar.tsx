import { ProjectSelect } from '@/shared/components/project-select'
import { SelectMenu } from '@/shared/components/select-menu'
import { cn } from '@/shared/lib/utils'
import { MakeAiReadyButton } from './make-ai-ready-button'
import { FILE_TYPE_FILTERS, SORT_OPTIONS } from '../types'
import type { ClientOption, ProjectOption } from '../types'

const EXTRACTION_STATUS_FILTERS: { label: string; value: string }[] = [
  { label: 'Failed', value: 'FAILED' },
  { label: 'Processing', value: 'PROCESSING' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Not extracted', value: 'NOT_QUEUED' },
  { label: 'Extracted', value: 'EXTRACTED' },
]

interface Props {
  typeFilter: string
  setTypeFilter: (v: string) => void
  extractionFilter: string
  setExtractionFilter: (v: string) => void
  accountFilter: string
  setAccountFilter: (v: string) => void
  projectFilter: string
  setProjectFilter: (v: string) => void
  sort: string
  setSort: (v: string) => void
  search: string
  setSearch: (v: string) => void
  searchInsideContent: boolean
  setSearchInsideContent: (v: boolean) => void
  clients: ClientOption[]
  projects: ProjectOption[]
  isBuilder: boolean
  isClient?: boolean
  compact?: boolean
}

export function FilesFilterBar({
  typeFilter,
  setTypeFilter,
  extractionFilter,
  setExtractionFilter,
  accountFilter,
  setAccountFilter,
  projectFilter,
  setProjectFilter,
  sort,
  setSort,
  search,
  setSearch,
  searchInsideContent,
  setSearchInsideContent,
  clients,
  projects,
  isBuilder,
  isClient = false,
  compact = false,
}: Props) {
  const accountOptions = [
    { value: '', label: 'All Accounts' },
    ...clients.map((c) => ({ value: c.id, label: c.name })),
  ]

  const searchInput = (
    <div className={cn('relative', compact ? 'w-full sm:w-auto' : 'w-full sm:ml-auto sm:w-auto')}>
      <svg
        className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
      <input
        type="text"
        placeholder={!compact && searchInsideContent ? 'Search inside content…' : 'Search files...'}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="pl-9 pr-4 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10 placeholder:text-muted w-full sm:w-64 transition-all"
      />
    </div>
  )

  const sortSelect = (
    <SelectMenu
      value={sort}
      options={SORT_OPTIONS}
      onChange={setSort}
      ariaLabel="Sort files"
      className="min-w-36"
    />
  )

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {searchInput}
        {sortSelect}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1 flex-wrap">
        {FILE_TYPE_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setTypeFilter(f.value)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:outline-none',
              typeFilter === f.value ? 'bg-ink text-surface' : 'text-muted hover:bg-warm',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {!isClient && (
        <>
          <div className="w-px h-6 bg-border" />

          <div className="flex items-center gap-1 flex-wrap">
            {EXTRACTION_STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                onClick={() => setExtractionFilter(extractionFilter === f.value ? '' : f.value)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:outline-none',
                  extractionFilter === f.value ? 'bg-ink text-surface' : 'text-muted hover:bg-warm',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="w-px h-6 bg-border" />

      {!isBuilder && !isClient && (
        <SelectMenu
          value={accountFilter}
          options={accountOptions}
          onChange={setAccountFilter}
          ariaLabel="Filter by account"
          searchable
          className="min-w-40"
        />
      )}

      <ProjectSelect
        projects={projects}
        value={projectFilter}
        onChange={setProjectFilter}
        emptyLabel="All Projects"
        ariaLabel="Filter by project"
        className="w-60"
      />

      {!isClient && projectFilter && <MakeAiReadyButton projectId={projectFilter} />}

      {searchInput}

      <label className="flex items-center gap-1.5 text-sm text-muted cursor-pointer select-none">
        <input
          type="checkbox"
          checked={searchInsideContent}
          onChange={(e) => setSearchInsideContent(e.target.checked)}
          className="rounded"
        />
        Search inside content
      </label>

      {sortSelect}
    </div>
  )
}
