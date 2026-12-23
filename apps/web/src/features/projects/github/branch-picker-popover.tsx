import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Popover } from '@/shared/components/popover'
import { useDebounce } from '@/shared/hooks/use-debounce'
import { useMappedRepositoryBranches } from './use-project-repositories'

export function BranchPickerPopover({
  projectId,
  mappingId,
  configuredBranch,
  githubDefaultBranch,
  pending,
  openRequest,
  onChange,
}: {
  projectId: string
  mappingId: string
  configuredBranch: string
  githubDefaultBranch: string
  pending: boolean
  openRequest?: number
  onChange: (branch: string) => void
}) {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const debounced = useDebounce(query, 200)
  const branches = useMappedRepositoryBranches(projectId, mappingId, open, debounced)
  useEffect(() => {
    if (openRequest) setOpen(true)
  }, [openRequest])

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
      >
        {configuredBranch} <ChevronDown className="h-3 w-3" />
      </button>
      <Popover anchorRef={anchorRef} open={open} onClose={() => setOpen(false)} align="start">
        <div className="w-72 rounded-xl border border-border bg-white p-2 shadow-xl">
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search branches…"
              className="h-8 w-full rounded-lg border border-border pl-8 pr-2 text-sm outline-none"
            />
          </div>
          <div className="max-h-56 overflow-y-auto">
            {(branches.data ?? []).map((branch) => (
              <button
                key={branch}
                type="button"
                disabled={pending}
                onClick={() => {
                  onChange(branch)
                  setOpen(false)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-warm"
              >
                <span className="min-w-0 flex-1 truncate">{branch}</span>
                {branch === githubDefaultBranch && (
                  <span className="text-[10px] text-muted">GitHub default</span>
                )}
                {branch === configuredBranch && <Check className="h-3.5 w-3.5" />}
              </button>
            ))}
            {!branches.isLoading && branches.data?.length === 0 && (
              <p className="px-2 py-3 text-sm text-muted">No branches found</p>
            )}
          </div>
        </div>
      </Popover>
    </>
  )
}
