import { useMemo } from 'react'
import { AddFilterButton } from './add-filter-button'
import {
  DEFAULT_OPERATOR_LABELS,
  defaultValueForOp as builtInDefaultValueForOp,
} from './default-operators'
import { FilterPill } from './filter-pill'
import type {
  AsyncEditorRegistry,
  FieldConfig,
  FilterCondition,
  FilterValue,
  LookupMap,
  PaginationInfo,
} from './types'

interface FilterBarProps<F extends string, O extends string> {
  fields: FieldConfig<F, O>[]
  conditions: FilterCondition<F, O>[]
  onAdd: (c: Omit<FilterCondition<F, O>, 'id'>) => void
  onUpdate: (id: string, patch: Partial<FilterCondition<F, O>>) => void
  onRemove: (id: string) => void
  onClear: () => void
  lookups?: LookupMap
  operatorLabels?: Record<string, string>
  categoryLabels?: Record<string, string>
  asyncEditors?: AsyncEditorRegistry
  defaultValueForOp?: (op: O) => FilterValue
  pagination?: PaginationInfo
}

export function FilterBar<F extends string, O extends string>({
  fields,
  conditions,
  onAdd,
  onUpdate,
  onRemove,
  onClear,
  lookups,
  operatorLabels = DEFAULT_OPERATOR_LABELS,
  categoryLabels,
  asyncEditors,
  defaultValueForOp,
  pagination,
}: FilterBarProps<F, O>) {
  const fieldByKey = useMemo(() => {
    const out = {} as Record<F, FieldConfig<F, O>>
    for (const f of fields) out[f.field] = f
    return out
  }, [fields])

  const resolvedLookups: LookupMap = lookups ?? {}
  const resolvedDefault = defaultValueForOp ?? ((op: O) => builtInDefaultValueForOp(op))

  return (
    <div className="flex flex-wrap items-center gap-2">
      {conditions.map((c) => (
        <FilterPill
          key={c.id}
          condition={c}
          fieldByKey={fieldByKey}
          lookups={resolvedLookups}
          operatorLabels={operatorLabels}
          asyncEditors={asyncEditors}
          defaultValueForOp={resolvedDefault}
          onChange={(patch) => onUpdate(c.id, patch)}
          onRemove={() => onRemove(c.id)}
        />
      ))}
      <AddFilterButton
        fields={fields}
        operatorLabels={operatorLabels}
        categoryLabels={categoryLabels}
        asyncEditors={asyncEditors}
        defaultValueForOp={resolvedDefault}
        onPick={onAdd}
      />
      {conditions.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="text-xs text-muted hover:text-ink px-2 py-1"
        >
          Clear all
        </button>
      )}
      {pagination && (
        <span className="text-[11px] text-muted ml-auto">
          Showing {(pagination.page - 1) * pagination.limit + 1}–
          {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
          {pagination.total.toLocaleString()}
        </span>
      )}
    </div>
  )
}
