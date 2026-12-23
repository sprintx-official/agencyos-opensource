import { FilterBar, type FieldConfig, type LookupMap } from '@/shared/components/filter'
import type { FilterOperator, TaskFilterCondition, TaskFilterField } from '@agencyos/validation'
import { SelectMenu } from '@/shared/components/select-menu'
import { TASK_ASYNC_EDITORS } from '../filters/async-editors'
import type { TaskSort, TaskSortOption, TaskSortView } from './task-table/sort-tasks'

interface TaskFilterToolbarProps {
  fields: FieldConfig<TaskFilterField, FilterOperator>[]
  conditions: TaskFilterCondition[]
  lookups: LookupMap
  view: TaskSortView
  sort: TaskSort
  sortOptions: TaskSortOption[]
  meMode: boolean
  canUseMeMode: boolean
  onToggleMeMode: () => void
  showClosed?: boolean
  onToggleShowClosed?: () => void
  onSortChange: (sort: TaskSort) => void
  onAdd: (condition: Omit<TaskFilterCondition, 'id'>) => void
  onUpdate: (id: string, patch: Partial<TaskFilterCondition>) => void
  onRemove: (id: string) => void
  onClear: () => void
}

export function TaskFilterToolbar({
  fields,
  conditions,
  lookups,
  view,
  sort,
  sortOptions,
  meMode,
  canUseMeMode,
  onToggleMeMode,
  showClosed,
  onToggleShowClosed,
  onSortChange,
  onAdd,
  onUpdate,
  onRemove,
  onClear,
}: TaskFilterToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onToggleMeMode}
        aria-pressed={meMode}
        disabled={!canUseMeMode}
        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          meMode
            ? 'border-accent bg-accent text-white'
            : 'border-border border-dashed bg-white text-muted hover:border-ink/20 hover:text-ink'
        }`}
      >
        Me
      </button>
      {showClosed !== undefined && (
        <button
          type="button"
          onClick={onToggleShowClosed}
          aria-pressed={showClosed}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
            showClosed
              ? 'border-accent bg-accent text-white'
              : 'border-border border-dashed bg-white text-muted hover:border-ink/20 hover:text-ink'
          }`}
        >
          {showClosed ? 'Hide closed' : 'Show closed'}
        </button>
      )}
      <div className="flex items-center gap-2">
        <SelectMenu
          ariaLabel={`${view} task sort field`}
          value={sort.by}
          onChange={(by) => onSortChange({ by, order: by === 'relevance' ? 'asc' : sort.order })}
          options={sortOptions.map((option) => ({
            value: option.value,
            label: `Sort: ${option.label}`,
          }))}
          className="min-w-0 rounded-full bg-white py-1.5 text-xs font-medium"
        />
        {sort.by !== 'relevance' && (
          <button
            type="button"
            onClick={() =>
              onSortChange({
                by: sort.by,
                order: sort.order === 'asc' ? 'desc' : 'asc',
              })
            }
            className="rounded-full border border-border bg-white px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-ink/20 hover:text-ink"
            aria-label={`Sort ${sort.order === 'asc' ? 'descending' : 'ascending'}`}
          >
            {sort.order === 'asc' ? 'Asc' : 'Desc'}
          </button>
        )}
      </div>
      <FilterBar
        fields={fields}
        conditions={conditions}
        lookups={lookups}
        asyncEditors={TASK_ASYNC_EDITORS}
        onAdd={onAdd}
        onUpdate={onUpdate}
        onRemove={onRemove}
        onClear={onClear}
      />
    </div>
  )
}
