import { useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/shared/lib/auth'
import { OpportunityTable } from '@/features/opportunities/components/opportunity-table/opportunity-table'
import { FilterBar } from '@/features/opportunities/components/filter-bar'
import { LostReasonDialog } from '@/features/opportunities/components/lost-reason-dialog'
import { applyOpportunityFilters } from '@/features/opportunities/lib/apply-opportunity-filters'
import type { OpportunitiesFilter } from '@/features/opportunities/hooks/use-opportunity-filters'
import type { AccountOption } from '@/features/opportunities/components/opportunity-table/column-types'
import type { OpportunityInfo } from '@agencyos/types'
import { useBdUsers, useOpportunityRowMutations } from '@/shared/hooks/use-dashboard-shared'

function sortOpportunities(
  rows: OpportunityInfo[],
  sort: string,
  order: 'asc' | 'desc',
): OpportunityInfo[] {
  const dir = order === 'asc' ? 1 : -1
  const get = (o: OpportunityInfo): string | number => {
    switch (sort) {
      case 'title':
        return o.title.toLowerCase()
      case 'status':
        return o.status
      case 'budget':
        return o.budget ?? -Infinity
      case 'postedAt':
        return o.postedAt ? new Date(o.postedAt).getTime() : -Infinity
      default:
        return new Date(o.createdAt).getTime()
    }
  }
  return [...rows].sort((a, b) => {
    const av = get(a)
    const bv = get(b)
    if (av < bv) return -1 * dir
    if (av > bv) return 1 * dir
    return 0
  })
}

export function OpportunityDrilldownBody({
  rows,
  isLoading,
}: {
  rows: OpportunityInfo[]
  isLoading: boolean
}) {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const [sort, setSortCol] = useState('budget')
  const [order, setOrder] = useState<'asc' | 'desc'>('desc')
  const [filter, setFilter] = useState<OpportunitiesFilter>({})
  const [lostPrompt, setLostPrompt] = useState<OpportunityInfo | null>(null)

  function patchFilter(patch: Partial<OpportunitiesFilter>) {
    setFilter((prev) => ({ ...prev, ...patch }))
  }
  function clearFilter() {
    setFilter({})
  }
  const isFilterActive = Boolean(
    filter.subcategory?.length ||
    filter.type?.length ||
    filter.platform?.length ||
    filter.status?.length ||
    filter.assignee?.length ||
    filter.minBudget != null ||
    filter.maxBudget != null,
  )

  const filtered = useMemo(
    () => applyOpportunityFilters(rows, filter, user?.id),
    [rows, filter, user?.id],
  )
  const opportunities = useMemo(
    () => sortOpportunities(filtered, sort, order),
    [filtered, sort, order],
  )

  const accountOptions = useMemo<AccountOption[]>(() => {
    const map = new Map<string, AccountOption>()
    for (const o of rows) {
      if (o.account) map.set(o.account.id, { id: o.account.id, name: o.account.name })
    }
    return [...map.values()]
  }, [rows])

  const { data: bdUsers = [] } = useBdUsers()

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['fiverr-dashboard'] })
    queryClient.invalidateQueries({ queryKey: ['opportunities-list'] })
    queryClient.invalidateQueries({ queryKey: ['opportunities-pipeline'] })
    queryClient.invalidateQueries({ queryKey: ['opportunities-inbox'] })
    queryClient.invalidateQueries({ queryKey: ['opportunities-inbox-count'] })
  }

  const {
    fieldUpdate: fieldUpdateMutation,
    status: statusMutation,
    remove: deleteMutation,
  } = useOpportunityRowMutations(invalidate)

  function handleStatusChange(id: string, status: string) {
    if (status === 'LOST') {
      const opportunity = rows.find((r) => r.id === id)
      if (opportunity) setLostPrompt(opportunity)
      return
    }
    statusMutation.mutate({ id, status })
  }

  function handleSort(col: string) {
    if (sort === col) setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))
    else {
      setSortCol(col)
      setOrder('asc')
    }
  }

  return (
    <div className="flex flex-col gap-3 min-h-0 flex-1">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <FilterBar
          filter={filter}
          setFilter={patchFilter}
          clear={clearFilter}
          isActive={isFilterActive}
          hidePlatform
        />
        {isFilterActive && (
          <span className="text-xs text-muted whitespace-nowrap">
            {filtered.length} of {rows.length}
          </span>
        )}
      </div>

      <div className="overflow-y-auto min-h-100 max-h-[70vh]">
        <OpportunityTable
          opportunities={opportunities}
          isLoading={isLoading}
          onFieldUpdate={(id, body) => fieldUpdateMutation.mutateAsync({ id, data: body })}
          onStatusChange={handleStatusChange}
          onDelete={(id) => deleteMutation.mutate(id)}
          onOpenDetail={() => {}}
          bdUsers={bdUsers}
          accounts={accountOptions}
          sort={sort}
          order={order}
          onSort={handleSort}
        />
      </div>

      {lostPrompt && (
        <LostReasonDialog
          opportunityTitle={lostPrompt.title}
          initialReason={lostPrompt.lostReason}
          initialNote={lostPrompt.lostNote}
          isSubmitting={statusMutation.isPending}
          onCancel={() => setLostPrompt(null)}
          onConfirm={({ lostReason, lostNote }) => {
            statusMutation.mutate(
              { id: lostPrompt.id, status: 'LOST', lostReason, lostNote },
              { onSuccess: () => setLostPrompt(null) },
            )
          }}
        />
      )}
    </div>
  )
}
