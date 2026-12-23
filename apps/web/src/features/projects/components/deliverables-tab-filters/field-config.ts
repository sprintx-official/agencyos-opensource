import type { FieldConfig, FieldOption } from '@/shared/components/filter'
import type { DeliverableFilterField, FilterOperator } from '@agencyos/validation'
import {
  BILLING_TYPE_OPTIONS,
  ORDER_TYPE_OPTIONS,
  STATUS_OPTIONS,
} from '@/features/projects/deliverables-list/constants'

function toFieldOptions(opts: { value: string; label: string }[]): FieldOption[] {
  return opts.map((o) => ({ value: o.value, label: o.label }))
}

export const DELIVERABLE_FIELDS: FieldConfig<DeliverableFilterField, FilterOperator>[] = [
  {
    field: 'status',
    label: 'Status',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: toFieldOptions(STATUS_OPTIONS),
  },
  {
    field: 'assignee',
    label: 'Assignee',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'deliverable:multi-assignee',
  },
  {
    field: 'billingType',
    label: 'Billing Type',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: toFieldOptions(BILLING_TYPE_OPTIONS),
  },
  {
    field: 'orderType',
    label: 'Order Type',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: toFieldOptions(ORDER_TYPE_OPTIONS),
  },
  {
    field: 'hasAssignee',
    label: 'Has Assignee',
    operators: ['is_true', 'is_false'],
    defaultOp: 'is_true',
    editorFor: () => 'none',
  },
]
