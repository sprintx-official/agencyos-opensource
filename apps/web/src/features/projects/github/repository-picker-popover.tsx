import { useRef, useState } from 'react'
import type { GitHubRepositoryOption } from '@agencyos/types'
import { Check, GitBranch, Plus, Search } from 'lucide-react'
import { Popover } from '@/shared/components/popover'
import { useDebounce } from '@/shared/hooks/use-debounce'
import { useAvailableRepositories } from './use-project-repositories'

export function RepositoryPickerPopover({
  mappedIds,
  pending,
  onAdd,
}: {
  mappedIds: Set<string>
  pending: boolean
  onAdd: (repositories: GitHubRepositoryOption[]) => void
}) {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const debouncedQuery = useDebounce(query, 250)
  const repositories = useAvailableRepositories(open, debouncedQuery)

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const add = () => {
    const choices = (repositories.data ?? []).filter((repo) => selected.has(repo.repositoryId))
    if (!choices.length) return
    onAdd(choices)
    setSelected(new Set())
    setOpen(false)
  }

  return (
    <>
      <button
        data-manage="projects"
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-xs font-medium text-white"
      >
        <Plus className="h-3.5 w-3.5" /> Add repository
      </button>
      <Popover anchorRef={anchorRef} open={open} onClose={() => setOpen(false)} align="end">
        <div className="w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-border bg-white p-3 shadow-xl">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search repositories…"
              className="h-9 w-full rounded-lg border border-border pl-9 pr-3 text-sm outline-none"
            />
          </div>
          <div className="mt-2 max-h-64 overflow-y-auto">
            {repositories.isLoading && <p className="p-3 text-sm text-muted">Loading…</p>}
            {(repositories.data ?? []).map((repository) => {
              const disabled = mappedIds.has(repository.repositoryId)
              const active = selected.has(repository.repositoryId)
              return (
                <button
                  key={`${repository.installationId}:${repository.repositoryId}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggle(repository.repositoryId)}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-warm disabled:opacity-45"
                >
                  <GitBranch className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">{repository.fullName}</span>
                    <span className="text-xs text-muted">
                      {repository.visibility} · default {repository.defaultBranch}
                    </span>
                  </span>
                  {(active || disabled) && <Check className="h-4 w-4" />}
                </button>
              )
            })}
            {repositories.hasNextPage && (
              <button
                type="button"
                disabled={repositories.isFetchingNextPage}
                onClick={() => void repositories.fetchNextPage()}
                className="w-full rounded-lg px-3 py-2 text-center text-xs font-medium text-muted hover:bg-warm disabled:opacity-50"
              >
                {repositories.isFetchingNextPage ? 'Loading more…' : 'Load more repositories'}
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-muted">
            All AgencyOS project members can receive agent-mediated findings, even without personal
            GitHub access.
          </p>
          <button
            type="button"
            disabled={!selected.size || pending}
            onClick={add}
            className="mt-3 w-full rounded-lg bg-ink px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Add {selected.size || ''} selected
          </button>
        </div>
      </Popover>
    </>
  )
}
