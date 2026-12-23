import { useEffect, useMemo, useState } from 'react'
import type { User } from '@agencyos/types'
import type { OpportunityInfo } from '../types'
import type { OpportunitiesFilter } from '../hooks/use-opportunity-filters'
import {
  useOpportunityList,
  type ListSortField,
  type ListSortOrder,
} from '../hooks/use-opportunity-list'
import type { AccountOption, OpportunityFieldUpdate } from './opportunity-table/column-types'
import { OpportunityTable } from './opportunity-table/opportunity-table'

interface Props {
  filter: OpportunitiesFilter
  onFieldUpdate: OpportunityFieldUpdate
  onStatusChange: (id: string, status: string) => void
  onDelete: (id: string) => void
  onOpenDetail: (opportunity: OpportunityInfo) => void
  bdUsers: User[]
  accounts: AccountOption[]
}

const PAGE_SIZE = 50

export function OpportunityListView({
  filter,
  onFieldUpdate,
  onStatusChange,
  onDelete,
  onOpenDetail,
  bdUsers,
  accounts,
}: Props) {
  const [sort, setSort] = useState<ListSortField>('createdAt')
  const [order, setOrder] = useState<ListSortOrder>('desc')
  const [page, setPage] = useState(1)

  const filterKey = useMemo(() => JSON.stringify(filter), [filter])

  useEffect(() => {
    setPage(1)
  }, [filterKey])

  const query = useOpportunityList({
    filter,
    statusFilter: filter.status,
    sort,
    order,
    page,
    pageSize: PAGE_SIZE,
  })
  const data = query.data?.data ?? []
  const total = query.data?.pagination.total ?? 0
  const totalPages = query.data?.pagination.totalPages ?? 1

  function handleSort(col: string) {
    const next = col as ListSortField
    if (sort === next) {
      setOrder(order === 'asc' ? 'desc' : 'asc')
    } else {
      setSort(next)
      setOrder('desc')
    }
    setPage(1)
  }

  return (
    <div className="space-y-3">
      <OpportunityTable
        opportunities={data}
        isLoading={query.isLoading}
        onFieldUpdate={onFieldUpdate}
        onStatusChange={onStatusChange}
        onDelete={onDelete}
        onOpenDetail={onOpenDetail}
        bdUsers={bdUsers}
        accounts={accounts}
        sort={sort}
        order={order}
        onSort={handleSort}
      />

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between text-xs text-muted px-1">
          <span>
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2 py-1 rounded border border-border disabled:opacity-40 hover:bg-warm/40 transition-colors"
            >
              ← Prev
            </button>
            <span className="px-2">
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2 py-1 rounded border border-border disabled:opacity-40 hover:bg-warm/40 transition-colors"
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
