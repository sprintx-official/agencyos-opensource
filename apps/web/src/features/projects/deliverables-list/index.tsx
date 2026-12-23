import { useEffect, useMemo, useRef, useState } from 'react'
import type { User } from '@agencyos/types'
import { deliverableFilterListSchema } from '@agencyos/validation'
import { FilterBar, useFilters } from '@/shared/components/filter'
import { ProjectsViewToggle } from '@/features/projects/components/projects-view-toggle'
import { useDeliverablesQuery, useUpdateDeliverable } from './api'
import { useAssignableUsers } from './meta'
import { buildDeliverableColumns } from './columns'
import { DeliverablesTable } from './deliverables-table'
import { DeliverablesPagination } from './pagination'
import {
  DELIVERABLE_LIST_FIELDS,
  DELIVERABLE_LIST_CATEGORY_LABELS,
} from './list-filters/field-config'
import { DELIVERABLE_LIST_ASYNC_EDITORS } from './list-filters/async-editors'
import { useDeliverableListFilterLookups } from './list-filters/use-lookups'
import { migrateLegacyDeliverableParams } from './list-filters/legacy-migration'

export function DeliverablesListPage() {
  const {
    state,
    encodedFilters,
    setSearch,
    setPage,
    setSort,
    addCondition,
    updateCondition,
    removeCondition,
    clearConditions,
  } = useFilters({
    schema: deliverableFilterListSchema,
    paramKey: 'f',
    migrateLegacyParams: migrateLegacyDeliverableParams,
  })

  const [searchInput, setSearchInput] = useState(state.search ?? '')
  useEffect(() => {
    if (searchInput === (state.search ?? '')) return
    const t = setTimeout(() => setSearch(searchInput || undefined), 300)
    return () => clearTimeout(t)
  }, [searchInput, state.search, setSearch])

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
  const updateRef = useRef(update)
  useEffect(() => {
    updateRef.current = update
  })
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
          updateRef.current.mutateAsync({ id, projectId, data: body }).then(() => undefined),
        getUsers: () => usersRef.current,
      }),
    [],
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <h1
            className="text-2xl md:text-3xl text-ink leading-tight"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            Deliverables
          </h1>
          <ProjectsViewToggle />
        </div>
        <div className="relative">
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
            placeholder="Search deliverables..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-9 pr-4 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10 placeholder:text-muted w-full sm:w-56 transition-all"
          />
        </div>
      </div>

      <FilterBar
        fields={DELIVERABLE_LIST_FIELDS}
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
