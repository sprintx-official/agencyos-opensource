import type { FieldConfig } from '@/shared/components/filter'
import type { FilterOperator, TaskFilterField } from '@agencyos/validation'
import { KANBAN_COLUMNS, taskPriorityBadge } from '@/shared/lib/constants'

const PRIORITY_OPTIONS = (['HIGH', 'MEDIUM', 'LOW'] as const).map((p) => ({
  value: p,
  label: taskPriorityBadge[p].label,
}))

const TYPE_OPTIONS = [
  { value: 'TASK', label: 'Task' },
  { value: 'BUG', label: 'Bug' },
  { value: 'CLIENT_REQUEST', label: 'Client request' },
]
const STATUS_OPTIONS = KANBAN_COLUMNS.map((c) => ({ value: c.id, label: c.label }))

export const TASK_FIELDS: FieldConfig<TaskFilterField, FilterOperator>[] = [
  {
    field: 'assignedToId',
    label: 'Assignee',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'task:multi-assignee',
  },
  {
    field: 'projectId',
    label: 'Project',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'task:multi-project',
  },
  {
    field: 'priority',
    label: 'Priority',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: PRIORITY_OPTIONS,
  },
  {
    field: 'type',
    label: 'Type',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: TYPE_OPTIONS,
  },
  {
    field: 'status',
    label: 'Status',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: STATUS_OPTIONS,
  },
  {
    field: 'completedProjects',
    label: 'Completed Project tasks',
    operators: ['is_any_of'],
    defaultOp: 'is_any_of',
    editorFor: () => 'multi-enum',
    options: [{ value: 'show', label: 'Show' }],
  },
]

export const TASK_FIELDS_NO_PROJECT: FieldConfig<TaskFilterField, FilterOperator>[] =
  TASK_FIELDS.filter((f) => f.field !== 'projectId' && f.field !== 'completedProjects')
