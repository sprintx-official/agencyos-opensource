import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { PortfolioStatus, PortfolioTermKind } from '@agencyos/types'
import { SearchSelect } from '@/shared/components/search-select'
import {
  usePortfolioList,
  usePortfolioListActions,
  usePortfolioMetadata,
} from '../hooks/use-portfolio'
import { PortfolioList } from './portfolio-list'

const statusOptions: Array<{ id: PortfolioStatus; name: string }> = [
  { id: 'DRAFT', name: 'Draft' },
  { id: 'SCHEDULED', name: 'Scheduled' },
  { id: 'PUBLISHED', name: 'Published' },
  { id: 'ARCHIVED', name: 'Archived' },
]

const termKindLabel: Record<PortfolioTermKind, string> = {
  CATEGORY: 'Category',
  PORTFOLIO_CATEGORY: 'Portfolio category',
  SERVICE: 'Service',
  INDUSTRY: 'Industry',
  TECHNOLOGY: 'Technology',
  TAG: 'Tag',
}

export function PortfolioHome() {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<PortfolioStatus | ''>('')
  const [termId, setTermId] = useState('')
  const filters = useMemo(
    () => ({ q: q || undefined, status: status || undefined, termId: termId || undefined }),
    [q, status, termId],
  )
  const query = usePortfolioList(filters)
  const actions = usePortfolioListActions(filters)
  const terms = usePortfolioMetadata().terms
  const termOptions = useMemo(
    () =>
      (terms.data ?? [])
        .map((term) => ({ id: term.id, name: `${termKindLabel[term.kind]}: ${term.name}` }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [terms.data],
  )
  const filtered = Boolean(q || status || termId)

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Portfolio</h1>
          <p className="mt-1 text-sm text-muted">
            Canonical case-study evidence for the website and AI agents. Drag to set website order;
            star to feature.
          </p>
        </div>
        <Link
          className="shrink-0 rounded-lg bg-[#252521] px-4 py-2.5 text-sm font-medium text-white"
          to="/portfolio/new"
          data-manage="portfolio"
        >
          New portfolio
        </Link>
      </header>
      <div className="flex flex-wrap gap-3">
        <input
          aria-label="Search portfolio"
          className="min-w-0 flex-1 rounded-lg border bg-white px-3 py-2 text-sm"
          onChange={(event) => setQ(event.target.value)}
          placeholder="Search title or summary"
          value={q}
        />
        <SearchSelect
          ariaLabel="Filter taxonomy"
          className="w-56"
          emptyLabel="All taxonomy"
          onChange={setTermId}
          options={termOptions}
          placeholder="All taxonomy"
          searchPlaceholder="Search categories, industries…"
          value={termId}
          variant="form"
        />
        <SearchSelect
          ariaLabel="Filter status"
          className="w-40"
          emptyLabel="All statuses"
          onChange={(value) => setStatus(value as PortfolioStatus | '')}
          options={statusOptions}
          placeholder="All statuses"
          value={status}
          variant="form"
        />
      </div>
      {query.isLoading ? (
        <p className="text-sm text-muted">Loading portfolio…</p>
      ) : query.isError ? (
        <p className="text-sm text-red-600">Could not load portfolio.</p>
      ) : (
        <PortfolioList
          canReorder={!filtered}
          entries={query.data ?? []}
          onMarkCurrent={(entry) => actions.markCurrent.mutate(entry.id)}
          onReorder={(entries) => actions.reorder.mutate(entries)}
          onToggleFeatured={(entry) => actions.feature.mutate({ entry, featured: !entry.featured })}
        />
      )}
    </div>
  )
}
