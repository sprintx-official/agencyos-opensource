import type { FieldConfig } from '@/shared/components/filter'
import type { BlockerFilterField, FilterOperator } from '@agencyos/validation'

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'RESOLVED', label: 'Resolved' },
]

export const BLOCKER_FIELDS: FieldConfig<BlockerFilterField, FilterOperator>[] = [
  {
    field: 'status',
    label: 'Status',
    operators: ['is'],
    defaultOp: 'is',
    editorFor: () => 'single-enum',
    options: STATUS_OPTIONS,
  },
  {
    field: 'assignedToId',
    label: 'Assignee',
    operators: ['is'],
    defaultOp: 'is',
    editorFor: () => 'blocker:single-assignee',
  },
  {
    field: 'projectId',
    label: 'Project',
    operators: ['is'],
    defaultOp: 'is',
    editorFor: () => 'blocker:single-project',
  },
]

export const BLOCKER_FIELDS_NO_PROJECT: FieldConfig<BlockerFilterField, FilterOperator>[] =
  BLOCKER_FIELDS.filter((f) => f.field !== 'projectId')
