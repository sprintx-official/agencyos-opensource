import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useDeleteAccount, useUpdateAccount } from '@/features/accounts/api'
import { FilterBar, useFilters } from '@/shared/components/filter'
import { accountFilterListSchema } from '@agencyos/validation'
import { AccountPipeline } from '@/features/accounts/components/account-pipeline'
import {
  AccountTable,
  LoadingSpinner,
  EmptyState,
} from '@/features/accounts/components/account-table'
import { ACCOUNT_FIELDS, CATEGORY_LABELS } from '@/features/accounts/filters/field-config'
import { ACCOUNT_ASYNC_EDITORS } from '@/features/accounts/filters/async-editors'
import { useAccountFilterLookups } from '@/features/accounts/filters/use-lookups'
import { migrateLegacyAccountParams } from '@/features/accounts/filters/legacy-migration'
import { useOwnerOptions, useTagsMeta } from '@/features/accounts/filters/use-filter-meta'
import { Pagination } from '@/features/accounts/components/pagination'
import { BulkActionBar } from '@/features/accounts/components/bulk-action-bar'
import { QuickPeekDrawer } from '@/features/accounts/components/quick-peek-drawer'
import { useAccountsQuery } from '@/features/accounts/hooks/use-accounts-query'
import { ACCOUNT_VIEWS, type AccountView } from '@/features/accounts/account-views'
import type { Account } from '@agencyos/types'

const PIPELINE_STATUSES = ['PROSPECT', 'INQUIRY', 'CONTACTED', 'ENGAGED']

export function Accounts() {
  const location = useLocation()
  const view: AccountView = location.pathname.endsWith('/list') ? 'list' : 'kanban'
  const [peekId, setPeekId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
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
    schema: accountFilterListSchema,
    migrateLegacyParams: migrateLegacyAccountParams,
  })
  const lookups = useAccountFilterLookups()
  const queryClient = useQueryClient()
  const quickAddRef = useRef<HTMLInputElement>(null)

  const [searchInput, setSearchInput] = useState(state.search || '')
  useEffect(() => {
    const desired = searchInput || undefined
    if (desired === state.search) return
    const t = setTimeout(() => setSearch(desired), 300)
    return () => clearTimeout(t)
  }, [searchInput, setSearch, state.search])

  // Selected ids may no longer be on screen after a filter change.
  const selectionKey = useMemo(
    () => `${encodedFilters}|${state.search ?? ''}|${state.sort}|${state.order}|${state.page}`,
    [encodedFilters, state.search, state.sort, state.order, state.page],
  )
  useEffect(() => {
    setSelectedIds(new Set())
  }, [selectionKey])

  const listArgs = {
    encodedFilters,
    search: state.search,
    sort: state.sort,
    order: state.order,
    page: state.page,
  }
  const pipelineArgs = {
    encodedFilters,
    search: state.search,
    pipelineStatus: PIPELINE_STATUSES,
    limit: 200,
  }

  const { data: accountsData, isLoading } = useAccountsQuery(listArgs, view === 'list')
  const accounts = accountsData?.accounts ?? []
  const pagination = accountsData?.pagination

  const { data: pipelineData, isLoading: isPipelineLoading } = useAccountsQuery(
    pipelineArgs,
    view === 'kanban',
  )
  const pipelineAccounts = pipelineData?.accounts ?? []

  // Loaded here because the bulk action bar and quick-peek drawer also use them.
  const { data: tags = [] } = useTagsMeta()
  const { data: bdUsers = [] } = useOwnerOptions()

  const deleteMutation = useDeleteAccount({
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['accounts'],
        predicate: (q) => Array.isArray(q.queryKey) && q.queryKey[1] !== 'select-options',
      })
      toast.success('Account deleted')
    },
    onError: () => toast.error('Failed to delete account'),
  })

  const fieldUpdateMutation = useUpdateAccount<{ previous?: { accounts: Account[] } }>({
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ['accounts'] })
      const previous = queryClient.getQueryData<{ accounts: Account[] }>(['accounts', listArgs])
      queryClient.setQueryData<{ accounts: Account[] }>(['accounts', listArgs], (old) =>
        old
          ? { ...old, accounts: old.accounts.map((c) => (c.id === id ? { ...c, ...data } : c)) }
          : old,
      )
      return { previous }
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(['accounts', listArgs], ctx.previous)
      toast.error('Failed to update account')
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ['accounts'],
        predicate: (q) => Array.isArray(q.queryKey) && q.queryKey[1] !== 'select-options',
      })
    },
  })

  async function handleFieldUpdate(id: string, data: Record<string, unknown>) {
    await fieldUpdateMutation.mutateAsync({ id, data })
  }

  function handleStatusChange(id: string, status: string) {
    fieldUpdateMutation.mutate({ id, data: { status } })
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleAll() {
    const allOnPage = accounts.map((a) => a.id)
    const allSelected = allOnPage.every((id) => selectedIds.has(id))
    setSelectedIds(allSelected ? new Set() : new Set(allOnPage))
  }

  function handleSort(col: string) {
    if (state.sort === col) {
      setSort(col, state.order === 'asc' ? 'desc' : 'asc')
    } else {
      setSort(col, 'asc')
    }
  }

  return (
    <div className="flex flex-col h-full min-h-0 gap-6 px-4 py-4 sm:px-6 sm:py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1
          className="text-2xl md:text-3xl text-ink leading-tight"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Accounts
        </h1>
        <div className="flex items-center gap-3">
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
              placeholder="Search accounts..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 pr-4 py-1.5 text-sm border border-border rounded-lg bg-white focus:outline-none focus:border-ink/40 focus:ring-1 focus:ring-ink/10 placeholder:text-muted w-full sm:w-56 transition-all"
            />
          </div>
          <button
            data-manage="accounts"
            onClick={() => quickAddRef.current?.focus()}
            className="flex items-center gap-2 bg-accent text-surface text-sm font-medium px-4 py-1.5 rounded-lg hover:bg-accent/90 transition-colors"
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add Account
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1 border-b border-border">
        {ACCOUNT_VIEWS.map((v) => (
          <Link
            key={v.key}
            to={v.path}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px no-underline ${
              view === v.key
                ? 'border-ink text-ink'
                : 'border-transparent text-muted hover:text-ink/70'
            }`}
          >
            {v.label}
          </Link>
        ))}
      </div>

      <FilterBar
        fields={ACCOUNT_FIELDS}
        conditions={state.conditions}
        lookups={lookups}
        asyncEditors={ACCOUNT_ASYNC_EDITORS}
        categoryLabels={CATEGORY_LABELS}
        onAdd={addCondition}
        onUpdate={updateCondition}
        onRemove={removeCondition}
        onClear={clearConditions}
        pagination={view === 'list' ? pagination : undefined}
      />

      {view === 'list' && selectedIds.size > 0 && (
        <BulkActionBar
          selectedIds={selectedIds}
          onClear={() => setSelectedIds(new Set())}
          bdUsers={bdUsers}
          tags={tags}
        />
      )}

      {view === 'kanban' && (
        <div className="flex-1 min-h-0 flex flex-col gap-3">
          {isPipelineLoading ? (
            <LoadingSpinner />
          ) : pipelineAccounts.length === 0 ? (
            <EmptyState message="No pipeline accounts" />
          ) : (
            <>
              <AccountPipeline clients={pipelineAccounts} onStatusChange={handleStatusChange} />
              {pipelineData?.pagination && pipelineData.pagination.total > 200 && (
                <p className="text-[11px] text-muted px-5 py-2">
                  Showing 200 of {pipelineData.pagination.total} — use filters to narrow
                </p>
              )}
            </>
          )}
        </div>
      )}

      {view === 'list' && (
        <div className="flex-1 min-h-0 flex flex-col gap-3">
          <AccountTable
            accounts={accounts}
            isLoading={isLoading}
            onFieldUpdate={handleFieldUpdate}
            quickAddRef={quickAddRef}
            bdUsers={bdUsers}
            onDelete={(id) => deleteMutation.mutate(id)}
            onPeek={setPeekId}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onToggleAll={toggleAll}
            sort={state.sort || 'createdAt'}
            order={state.order || 'desc'}
            onSort={handleSort}
          />
          {pagination && <Pagination pagination={pagination} onPageChange={setPage} />}
        </div>
      )}

      {peekId && (
        <QuickPeekDrawer
          accountId={peekId}
          accounts={accounts}
          onClose={() => setPeekId(null)}
          onNavigate={setPeekId}
          bdUsers={bdUsers}
        />
      )}
    </div>
  )
}
