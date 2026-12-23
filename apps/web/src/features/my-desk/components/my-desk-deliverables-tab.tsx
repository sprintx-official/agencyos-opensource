import { useEffect, useMemo, useRef, useState } from 'react'
import type { User } from '@agencyos/types'
import { deliverableFilterListSchema, type DeliverableFilterCondition } from '@agencyos/validation'
import { FilterBar, useFilters, encodeFilters } from '@/shared/components/filter'
import {
  useDeliverablesQuery,
  useUpdateDeliverable,
} from '@/features/projects/deliverables-list/api'
import { useAssignableUsers } from '@/features/projects/deliverables-list/meta'
import { buildDeliverableColumns } from '@/features/projects/deliverables-list/columns'
import { DeliverablesTable } from '@/features/projects/deliverables-list/deliverables-table'
import { DeliverablesPagination } from '@/features/projects/deliverables-list/pagination'
import {
  DELIVERABLE_LIST_FIELDS,
  DELIVERABLE_LIST_CATEGORY_LABELS,
} from '@/features/projects/deliverables-list/list-filters/field-config'
import { DELIVERABLE_LIST_ASYNC_EDITORS } from '@/features/projects/deliverables-list/list-filters/async-editors'
import { useDeliverableListFilterLookups } from '@/features/projects/deliverables-list/list-filters/use-lookups'

const MINE: DeliverableFilterCondition = {
  id: 'my-desk-mine',
  field: 'assignee',
  op: 'is',
  value: ['me'],
}

const FIELDS = DELIVERABLE_LIST_FIELDS.filter((f) => f.field !== 'assignee')

export function MyDeskDeliverablesTab() {
  const {
    state,
    setSearch,
    setPage,
    setSort,
    addCondition,
    updateCondition,
    removeCondition,
    clearConditions,
  } = useFilters({ schema: deliverableFilterListSchema, paramKey: 'df' })

  const [searchInput, setSearchInput] = useState(state.search ?? '')

  useEffect(() => {
    if (searchInput === (state.search ?? '')) return
    const t = setTimeout(() => setSearch(searchInput || undefined), 300)
    return () => clearTimeout(t)
  }, [searchInput, state.search, setSearch])

  const conditions = useMemo(() => [MINE, ...state.conditions], [state.conditions])
  const encodedFilters = useMemo(() => encodeFilters(conditions), [conditions])

  const { data, isLoading } = useDeliverablesQuery({
    encodedFilters,
    search: state.search || undefined,
    sort: state.sort,
    order: state.order,
    page: state.page,
  })
  const rows = data?.deliverables ?? []
  const pagination = data?.pagination

  const update = useUpdateDeliverable()
  const { data: users = [] } = useAssignableUsers()
  const usersRef = useRef<User[]>(users)
  useEffect(() => {
    usersRef.current = users
  })

  const lookups = useDeliverableListFilterLookups()

  const columns = useMemo(
    () =>
      buildDeliverableColumns({
        onFieldUpdate: (id, projectId, body) =>
          update.mutateAsync({ id, projectId, data: body }).then(() => undefined),
        getUsers: () => usersRef.current,
      }),
    [update.mutateAsync],
  )

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4 overflow-y-auto px-5 py-4">
      <div className="flex justify-end">
        <input
          type="text"
          placeholder="Search my deliverables..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="px-3 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10 placeholder:text-muted w-full sm:w-56 transition-all"
        />
      </div>

      <FilterBar
        fields={FIELDS}
        conditions={state.conditions}
        lookups={lookups}
        asyncEditors={DELIVERABLE_LIST_ASYNC_EDITORS}
        categoryLabels={DELIVERABLE_LIST_CATEGORY_LABELS}
        onAdd={addCondition}
        onUpdate={updateCondition}
        onRemove={removeCondition}
        onClear={clearConditions}
        pagination={
          pagination
            ? { page: pagination.page, limit: pagination.limit, total: pagination.total }
            : undefined
        }
      />

      <div>
        <DeliverablesTable
          rows={rows}
          columns={columns}
          isLoading={isLoading}
          sort={state.sort}
          order={state.order}
          onSort={(col) =>
            setSort(col, col === state.sort ? (state.order === 'asc' ? 'desc' : 'asc') : 'asc')
          }
        />
        {pagination && (
          <DeliverablesPagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            limit={pagination.limit}
            onPageChange={setPage}
          />
        )}
      </div>
    </div>
  )
}
