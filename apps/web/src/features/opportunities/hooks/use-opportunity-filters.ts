import { useSearchParams } from 'react-router'

export interface OpportunitiesFilter {
  subcategory?: string[]
  type?: string[]
  platform?: string[]
  status?: string[]
  assignee?: string[]
  minBudget?: number
  maxBudget?: number
  from?: string
  to?: string
  search?: string
}

function parseList(raw: string | null): string[] | undefined {
  if (!raw) return undefined
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return parts.length > 0 ? parts : undefined
}

function parseNumber(raw: string | null): number | undefined {
  if (!raw) return undefined
  const n = Number(raw)
  return Number.isFinite(n) ? n : undefined
}

export function useOpportunityFilters(): {
  filter: OpportunitiesFilter
  setFilter: (patch: Partial<OpportunitiesFilter>) => void
  clear: () => void
  isActive: boolean
} {
  const [params, setParams] = useSearchParams()

  const filter: OpportunitiesFilter = {
    subcategory: parseList(params.get('subcategory')),
    type: parseList(params.get('type')),
    platform: parseList(params.get('platform')),
    status: parseList(params.get('status')),
    assignee: parseList(params.get('assignee')),
    minBudget: parseNumber(params.get('minBudget')),
    maxBudget: parseNumber(params.get('maxBudget')),
    search: params.get('search')?.trim() || undefined,
  }

  function setFilter(patch: Partial<OpportunitiesFilter>) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        function setOrDelete(key: string, value: string | undefined) {
          if (value == null || value === '') next.delete(key)
          else next.set(key, value)
        }
        if ('subcategory' in patch)
          setOrDelete(
            'subcategory',
            patch.subcategory?.length ? patch.subcategory.join(',') : undefined,
          )
        if ('type' in patch)
          setOrDelete('type', patch.type?.length ? patch.type.join(',') : undefined)
        if ('platform' in patch)
          setOrDelete('platform', patch.platform?.length ? patch.platform.join(',') : undefined)
        if ('status' in patch)
          setOrDelete('status', patch.status?.length ? patch.status.join(',') : undefined)
        if ('assignee' in patch)
          setOrDelete('assignee', patch.assignee?.length ? patch.assignee.join(',') : undefined)
        if ('minBudget' in patch)
          setOrDelete('minBudget', patch.minBudget != null ? String(patch.minBudget) : undefined)
        if ('maxBudget' in patch)
          setOrDelete('maxBudget', patch.maxBudget != null ? String(patch.maxBudget) : undefined)
        if ('search' in patch) setOrDelete('search', patch.search?.trim() || undefined)
        return next
      },
      { replace: true },
    )
  }

  function clear() {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('subcategory')
        next.delete('type')
        next.delete('platform')
        next.delete('status')
        next.delete('assignee')
        next.delete('minBudget')
        next.delete('maxBudget')
        next.delete('search')
        return next
      },
      { replace: true },
    )
  }

  const isActive = Boolean(
    filter.subcategory?.length ||
    filter.type?.length ||
    filter.platform?.length ||
    filter.status?.length ||
    filter.assignee?.length ||
    filter.minBudget != null ||
    filter.maxBudget != null ||
    filter.search,
  )

  return { filter, setFilter, clear, isActive }
}
