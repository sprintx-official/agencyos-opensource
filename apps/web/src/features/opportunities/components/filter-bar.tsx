import { useState, useEffect } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import type { OpportunitiesFilter } from '../hooks/use-opportunity-filters'
import { useSubcategoryGroups } from '../hooks/use-subcategory-groups'
import { useAssignableUsers } from '../hooks/use-bd-users'
import { PLATFORM_OPTIONS, STATUS_OPTIONS, TYPE_OPTIONS } from './filter-bar-options'
import { OpportunitySearchInput } from './opportunity-search-input'
import { CheckRow, Panel, Trigger, toggleValue, useMenu } from './filter-bar-primitives'

type SetFilter = (patch: Partial<OpportunitiesFilter>) => void

type CountedProps = { filter: OpportunitiesFilter; setFilter: SetFilter; count: number }
type BudgetProps = { filter: OpportunitiesFilter; setFilter: SetFilter; active: boolean }

export function FilterBar({
  filter,
  setFilter,
  clear,
  isActive,
  hidePlatform,
}: {
  filter: OpportunitiesFilter
  setFilter: SetFilter
  clear: () => void
  isActive: boolean
  hidePlatform?: boolean
}) {
  const subcatCount = filter.subcategory?.length ?? 0
  const assigneeCount = filter.assignee?.length ?? 0
  const budgetActive = filter.minBudget != null || filter.maxBudget != null

  return (
    <div className="flex flex-wrap items-center gap-2">
      <OpportunitySearchInput
        value={filter.search ?? ''}
        onChange={(v) => setFilter({ search: v })}
      />
      <StaticMultiMenu
        label="Type"
        options={TYPE_OPTIONS}
        selected={filter.type}
        count={filter.type?.length ?? 0}
        onToggle={(v) => setFilter({ type: toggleValue(filter.type, v) })}
      />
      <SubcategoryMenu filter={filter} setFilter={setFilter} count={subcatCount} />
      {!hidePlatform && (
        <StaticMultiMenu
          label="Platform"
          options={PLATFORM_OPTIONS}
          selected={filter.platform}
          count={filter.platform?.length ?? 0}
          onToggle={(v) => setFilter({ platform: toggleValue(filter.platform, v) })}
        />
      )}
      <StaticMultiMenu
        label="Status"
        options={STATUS_OPTIONS}
        selected={filter.status}
        count={filter.status?.length ?? 0}
        onToggle={(v) => setFilter({ status: toggleValue(filter.status, v) })}
      />
      <BudgetMenu filter={filter} setFilter={setFilter} active={budgetActive} />
      <AssigneeMenu filter={filter} setFilter={setFilter} count={assigneeCount} />
      {isActive && (
        <button
          type="button"
          onClick={clear}
          className="ml-1 text-xs text-muted hover:text-ink underline decoration-dotted"
        >
          Clear
        </button>
      )}
    </div>
  )
}

function StaticMultiMenu({
  label,
  options,
  selected,
  count,
  onToggle,
}: {
  label: string
  options: { value: string; label: string }[]
  selected: string[] | undefined
  count: number
  onToggle: (value: string) => void
}) {
  const { open, setOpen, wrapRef } = useMenu()
  const set = new Set(selected ?? [])

  return (
    <div ref={wrapRef} className="relative">
      <Trigger label={label} count={count} onClick={() => setOpen((v) => !v)} />
      {open && (
        <Panel onClose={() => setOpen(false)}>
          {options.map((o) => (
            <CheckRow
              key={o.value}
              checked={set.has(o.value)}
              label={o.label}
              onToggle={() => onToggle(o.value)}
            />
          ))}
        </Panel>
      )}
    </div>
  )
}

function SubcategoryMenu({ filter, setFilter, count }: CountedProps) {
  const { open, setOpen, wrapRef } = useMenu()
  const groupsQuery = useSubcategoryGroups()
  const selected = new Set(filter.subcategory ?? [])

  return (
    <div ref={wrapRef} className="relative">
      <Trigger label="Subcategory" count={count} onClick={() => setOpen((v) => !v)} />
      {open && (
        <Panel onClose={() => setOpen(false)} width="w-72">
          {groupsQuery.isLoading && <div className="px-3 py-2 text-xs text-muted">Loading…</div>}
          {!groupsQuery.isLoading && (groupsQuery.data?.length ?? 0) === 0 && (
            <div className="px-3 py-2 text-xs text-muted">No subcategories yet</div>
          )}
          {groupsQuery.data?.map((group) => (
            <div key={group.category} className="mb-1 last:mb-0">
              <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                {group.category}
              </div>
              {group.subcategories.map((sub) => (
                <CheckRow
                  key={sub}
                  checked={selected.has(sub)}
                  label={sub}
                  onToggle={() => setFilter({ subcategory: toggleValue(filter.subcategory, sub) })}
                />
              ))}
            </div>
          ))}
        </Panel>
      )}
    </div>
  )
}

function BudgetMenu({ filter, setFilter, active }: BudgetProps) {
  const { open, setOpen, wrapRef } = useMenu()

  const label = active ? `$${filter.minBudget ?? '0'}–${filter.maxBudget ?? '∞'}` : 'Budget'

  return (
    <div ref={wrapRef} className="relative">
      <Trigger label={label} active={active} onClick={() => setOpen((v) => !v)} />
      {open && (
        <Panel onClose={() => setOpen(false)} width="w-60">
          <div className="px-3 py-2 space-y-2">
            <BudgetInput
              label="Min"
              value={filter.minBudget}
              onCommit={(v) => setFilter({ minBudget: v })}
            />
            <BudgetInput
              label="Max"
              value={filter.maxBudget}
              onCommit={(v) => setFilter({ maxBudget: v })}
            />
          </div>
        </Panel>
      )}
    </div>
  )
}

function BudgetInput({
  label,
  value,
  onCommit,
}: {
  label: string
  value: number | undefined
  onCommit: (v: number | undefined) => void
}) {
  const [local, setLocal] = useState(value != null ? String(value) : '')

  useEffect(() => {
    setLocal(value != null ? String(value) : '')
  }, [value])

  function commit() {
    const trimmed = local.trim()
    if (trimmed === '') return onCommit(undefined)
    const n = Number(trimmed)
    onCommit(Number.isFinite(n) ? n : undefined)
  }

  return (
    <label className="flex items-center gap-2 text-xs text-ink">
      <span className="w-8 text-muted">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        placeholder="—"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        }}
        className="flex-1 px-2 py-1 rounded-md bg-white border border-border text-ink placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-accent"
      />
    </label>
  )
}

function AssigneeMenu({ filter, setFilter, count }: CountedProps) {
  const { open, setOpen, wrapRef } = useMenu()
  const { user } = useAuthStore()
  const usersQuery = useAssignableUsers()
  const selected = new Set(filter.assignee ?? [])

  const otherUsers = usersQuery.data?.filter((u) => u.id !== user?.id) ?? []

  return (
    <div ref={wrapRef} className="relative">
      <Trigger label="Assignee" count={count} onClick={() => setOpen((v) => !v)} />
      {open && (
        <Panel onClose={() => setOpen(false)}>
          <CheckRow
            checked={selected.has('mine')}
            label="Mine"
            onToggle={() => setFilter({ assignee: toggleValue(filter.assignee, 'mine') })}
          />
          <CheckRow
            checked={selected.has('unassigned')}
            label="Unassigned"
            onToggle={() => setFilter({ assignee: toggleValue(filter.assignee, 'unassigned') })}
          />
          {otherUsers.length > 0 && <div className="my-1 border-t border-border" />}
          {otherUsers.map((u) => (
            <CheckRow
              key={u.id}
              checked={selected.has(u.id)}
              label={`${u.firstName} ${u.lastName}`}
              onToggle={() => setFilter({ assignee: toggleValue(filter.assignee, u.id) })}
            />
          ))}
        </Panel>
      )}
    </div>
  )
}
