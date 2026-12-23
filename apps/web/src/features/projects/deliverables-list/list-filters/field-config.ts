import type { FieldConfig, FieldOption, ValueEditorKind } from '@/shared/components/filter'
import type { DeliverableFilterField, FilterOperator } from '@agencyos/validation'
import {
  BILLING_TYPE_OPTIONS,
  ORDER_TYPE_OPTIONS,
  STATUS_OPTIONS,
} from '@/features/projects/deliverables-list/constants'

type Field = FieldConfig<DeliverableFilterField, FilterOperator>

function toFieldOptions(opts: { value: string; label: string }[]): FieldOption[] {
  return opts.map((o) => ({ value: o.value, label: o.label }))
}

const DATE_OPS: FilterOperator[] = ['on', 'before', 'after', 'between', 'is_empty', 'is_not_empty']

function dateEditor(op: FilterOperator): ValueEditorKind {
  if (op === 'between') return 'date-range'
  if (op === 'is_empty' || op === 'is_not_empty') return 'none'
  return 'date'
}

function dateField(field: DeliverableFilterField, label: string): Field {
  return {
    field,
    label,
    category: 'dates',
    operators: DATE_OPS,
    defaultOp: 'on',
    editorFor: dateEditor,
  }
}

export const DELIVERABLE_LIST_CATEGORY_LABELS: Record<string, string> = {
  attributes: 'Status & Type',
  associations: 'Project & Account',
  people: 'People',
  value: 'Value',
  dates: 'Dates',
  flags: 'Flags',
}

export const DELIVERABLE_LIST_FIELDS: Field[] = [
  {
    field: 'status',
    label: 'Status',
    category: 'attributes',
    operators: ['is_any_of', 'is_not'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: toFieldOptions(STATUS_OPTIONS),
  },
  {
    field: 'orderType',
    label: 'Order Type',
    category: 'attributes',
    operators: ['is_any_of', 'is_not'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: toFieldOptions(ORDER_TYPE_OPTIONS),
  },
  {
    field: 'billingType',
    label: 'Billing Type',
    category: 'attributes',
    operators: ['is_any_of', 'is_not'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: toFieldOptions(BILLING_TYPE_OPTIONS),
  },
  {
    field: 'project',
    label: 'Project',
    category: 'associations',
    operators: ['is_any_of', 'is_not'],
    defaultOp: 'is_any_of',
    editorFor: () => 'deliverable:multi-project',
  },
  {
    field: 'account',
    label: 'Account',
    category: 'associations',
    operators: ['is_any_of', 'is_not'],
    defaultOp: 'is_any_of',
    editorFor: () => 'deliverable:multi-account',
  },
  {
    field: 'salesChannel',
    label: 'Sales Channel',
    category: 'associations',
    operators: ['is_any_of', 'is_not', 'is_empty', 'is_not_empty'],
    defaultOp: 'is_any_of',
    editorFor: (op) =>
      op === 'is_empty' || op === 'is_not_empty' ? 'none' : 'deliverable:multi-sales-channel',
  },
  {
    field: 'assignee',
    label: 'Assignee',
    category: 'people',
    operators: ['is_any_of', 'is_not', 'is_empty', 'is_not_empty'],
    defaultOp: 'is_any_of',
    editorFor: (op) =>
      op === 'is_empty' || op === 'is_not_empty' ? 'none' : 'deliverable:multi-assignee',
  },
  {
    field: 'budget',
    label: 'Budget',
    category: 'value',
    operators: ['eq', 'neq', 'gt', 'lt', 'between', 'is_empty', 'is_not_empty'],
    defaultOp: 'gt',
    editorFor: (op) => {
      if (op === 'between') return 'number-range'
      if (op === 'is_empty' || op === 'is_not_empty') return 'none'
      return 'number'
    },
  },
  dateField('bookingMonth', 'Booking Month'),
  dateField('internalDeadline', 'Internal Deadline'),
  dateField('realDeadline', 'Real Deadline'),
  dateField('orderAcceptedOn', 'Order Accepted On'),
  dateField('startDate', 'Start Date'),
  dateField('actualDeliveredOn', 'Actual Delivered On'),
  dateField('createdAt', 'Created'),
  {
    field: 'hasAssignee',
    label: 'Has Assignee',
    category: 'flags',
    operators: ['is_true', 'is_false'],
    defaultOp: 'is_true',
    editorFor: () => 'none',
  },
  {
    field: 'isOverdue',
    label: 'Is Overdue',
    category: 'flags',
    operators: ['is_true', 'is_false'],
    defaultOp: 'is_true',
    editorFor: () => 'none',
  },
]
