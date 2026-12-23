import type { ColumnDef } from '@tanstack/react-table'
import type { TaskInfo, TaskStatus, User } from '@agencyos/types'
import type { DataTableColumnMeta } from '@/shared/components/list-kit'
import { formatDate } from '@/shared/lib/format'
import { EditableTextCell, EditableDateCell } from '@/features/projects/deliverables-list/cells'
import { SelectCell, type SelectOption } from '@/features/projects/deliverables-list/select-cells'
import { ActionsCell, EditWrap, RecurringIcon } from './cells'
import { SidebarSearchSelect } from '../sidebar-search-select'
import { withCurrentOption } from '../task-sidebar-options'
import { TaskAssigneeCell } from '../task-assignee-cell'
import { TaskDeliverableCell } from './task-deliverable-cell'
import { taskDurationLabel } from '../../task-duration'

function meta(m: DataTableColumnMeta): DataTableColumnMeta {
  return m
}

const PRIORITY_OPTIONS: SelectOption[] = [
  { value: 'HIGH', label: 'High', badgeBg: 'bg-tag-red', badgeText: 'text-tag-red-text' },
  {
    value: 'MEDIUM',
    label: 'Medium',
    badgeBg: 'bg-tag-amber',
    badgeText: 'text-tag-amber-text',
  },
  { value: 'LOW', label: 'Low', badgeBg: 'bg-gray-100', badgeText: 'text-gray-600' },
]

const TYPE_OPTIONS: SelectOption[] = [
  { value: 'TASK', label: 'Task', badgeBg: 'bg-gray-100', badgeText: 'text-gray-600' },
  { value: 'BUG', label: 'Bug', badgeBg: 'bg-tag-red', badgeText: 'text-tag-red-text' },
  {
    value: 'CLIENT_REQUEST',
    label: 'Client request',
    badgeBg: 'bg-tag-blue',
    badgeText: 'text-tag-blue-text',
  },
]

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'TODO', label: 'To Do', badgeBg: 'bg-tag-blue', badgeText: 'text-tag-blue-text' },
  {
    value: 'IN_PROGRESS',
    label: 'In Progress',
    badgeBg: 'bg-tag-amber',
    badgeText: 'text-tag-amber-text',
  },
  {
    value: 'IN_REVIEW',
    label: 'In Review',
    badgeBg: 'bg-tag-purple',
    badgeText: 'text-tag-purple-text',
  },
  { value: 'DONE', label: 'Done', badgeBg: 'bg-tag-green', badgeText: 'text-tag-green-text' },
]

interface BuildTaskColumnsCtx {
  isRowEditable: (t: TaskInfo) => boolean
  canDelete: (t: TaskInfo) => boolean
  anyEditable: boolean
  onFieldUpdate: (id: string, data: Record<string, unknown>) => Promise<void>
  onEdit: (t: TaskInfo) => void
  onDelete: (id: string) => void
  getUsers: () => User[]
  getProjects: () => SelectOption[]
  getAccounts: () => SelectOption[]
  omitProject?: boolean
}

function wrap(editable: boolean, node: React.ReactNode) {
  return editable ? (
    <EditWrap>{node}</EditWrap>
  ) : (
    <div className="pointer-events-none w-full">{node}</div>
  )
}

export function buildTaskColumns(ctx: BuildTaskColumnsCtx): ColumnDef<TaskInfo, unknown>[] {
  const save = (id: string, data: Record<string, unknown>) => ctx.onFieldUpdate(id, data)

  const columns: ColumnDef<TaskInfo, unknown>[] = [
    {
      id: 'title',
      header: 'Title',
      cell: ({ row }) => {
        const t = row.original
        const isDone = t.status === 'DONE'
        return wrap(
          ctx.isRowEditable(t),
          <div
            className={`flex items-center gap-1.5 min-w-0 ${
              isDone ? 'line-through text-muted' : ''
            }`}
          >
            {t.isRecurring && <RecurringIcon />}
            <div className="flex-1 min-w-0">
              <EditableTextCell value={t.title} onSave={(v) => save(t.id, { title: v ?? '' })} />
            </div>
          </div>,
        )
      },
      meta: meta({ label: 'Title', defaultVisible: true, defaultWidth: 280, sortKey: 'title' }),
    },
    {
      id: 'priority',
      header: 'Priority',
      cell: ({ row }) => {
        const t = row.original
        return wrap(
          ctx.isRowEditable(t),
          <SelectCell
            value={t.priority}
            options={PRIORITY_OPTIONS}
            onSave={(v) => save(t.id, { priority: v })}
          />,
        )
      },
      meta: meta({
        label: 'Priority',
        defaultVisible: true,
        defaultWidth: 100,
        sortKey: 'priority',
      }),
    },
    {
      id: 'type',
      header: 'Type',
      cell: ({ row }) => {
        const t = row.original
        return wrap(
          ctx.isRowEditable(t),
          <SelectCell
            value={t.type}
            options={TYPE_OPTIONS}
            onSave={(v) => save(t.id, { type: v })}
          />,
        )
      },
      meta: meta({ label: 'Type', defaultVisible: false, defaultWidth: 130, sortKey: 'type' }),
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const t = row.original
        return wrap(
          ctx.isRowEditable(t),
          <SelectCell
            value={t.status}
            options={STATUS_OPTIONS}
            onSave={(v) => save(t.id, { status: v as TaskStatus })}
          />,
        )
      },
      meta: meta({ label: 'Status', defaultVisible: true, defaultWidth: 120, sortKey: 'status' }),
    },
    {
      id: 'project',
      header: 'Project',
      cell: ({ row }) => {
        const t = row.original
        return wrap(
          ctx.isRowEditable(t),
          <SidebarSearchSelect
            variant="cell"
            ariaLabel="Task project"
            searchPlaceholder="Search projects…"
            value={t.projectId ?? ''}
            options={withCurrentOption(
              ctx.getProjects().map((p) => ({ id: p.value, name: p.label })),
              t.projectId ?? null,
              t.project?.name,
            )}
            placeholder="—"
            onChange={(v) => {
              void save(t.id, { projectId: v || null }).catch(() => undefined)
            }}
          />,
        )
      },
      meta: meta({
        label: 'Project',
        defaultVisible: true,
        defaultWidth: 180,
        sortKey: 'project',
      }),
    },
    {
      id: 'deliverable',
      header: 'Deliverable',
      cell: ({ row }) => {
        const t = row.original
        return wrap(
          ctx.isRowEditable(t),
          <TaskDeliverableCell task={t} onSave={(v) => save(t.id, { deliverableId: v })} />,
        )
      },
      meta: meta({
        label: 'Deliverable',
        defaultVisible: true,
        defaultWidth: 180,
      }),
    },
    {
      id: 'dueDate',
      header: 'Due date',
      cell: ({ row }) => {
        const t = row.original
        return wrap(
          ctx.isRowEditable(t),
          <EditableDateCell value={t.dueDate} onSave={(v) => save(t.id, { dueDate: v })} />,
        )
      },
      meta: meta({
        label: 'Due date',
        defaultVisible: true,
        defaultWidth: 150,
        sortKey: 'dueDate',
      }),
    },
    {
      id: 'assignee',
      header: 'Assignee',
      cell: ({ row }) => {
        const t = row.original
        return wrap(
          ctx.isRowEditable(t),
          <TaskAssigneeCell task={t} onSave={(v) => save(t.id, { assignedToId: v })} />,
        )
      },
      meta: meta({
        label: 'Assignee',
        defaultVisible: true,
        defaultWidth: 200,
        sortKey: 'assignee',
      }),
    },
    {
      id: 'duration',
      header: 'Duration',
      cell: ({ row }) => {
        const t = row.original
        return (
          <span className="text-xs text-ink">
            {taskDurationLabel(t)}
            {!t.completedAt && <span className="ml-1 text-muted">so far</span>}
          </span>
        )
      },
      meta: meta({
        label: 'Duration',
        defaultVisible: true,
        defaultWidth: 130,
        sortKey: 'duration',
      }),
    },
    {
      id: 'account',
      header: 'Account',
      cell: ({ row }) => {
        const t = row.original
        return wrap(
          ctx.isRowEditable(t),
          <SelectCell
            value={t.accountId ?? null}
            options={ctx.getAccounts()}
            allowClear
            placeholder="—"
            onSave={(v) => save(t.id, { accountId: v })}
          />,
        )
      },
      meta: meta({
        label: 'Account',
        defaultVisible: false,
        defaultWidth: 160,
        sortKey: 'account',
      }),
    },
    {
      id: 'createdAt',
      header: 'Created',
      cell: ({ row }) => (
        <span className="text-sm text-muted">{formatDate(row.original.createdAt)}</span>
      ),
      meta: meta({
        label: 'Created',
        defaultVisible: false,
        defaultWidth: 140,
        sortKey: 'createdAt',
      }),
    },
  ]

  const filtered = ctx.omitProject ? columns.filter((c) => c.id !== 'project') : columns

  if (ctx.anyEditable) {
    filtered.push({
      id: 'actions',
      header: () => <span className="normal-case">Actions</span>,
      cell: ({ row }) => (
        <ActionsCell
          task={row.original}
          isEditable={ctx.isRowEditable(row.original)}
          canDelete={ctx.canDelete(row.original)}
          onEdit={ctx.onEdit}
          onDelete={ctx.onDelete}
        />
      ),
      enableResizing: false,
      meta: meta({ label: 'Actions', defaultVisible: true, defaultWidth: 90 }),
    })
  }

  return filtered
}

export const TASK_COLUMN_DEFAULT_ORDER: string[] = [
  'title',
  'priority',
  'type',
  'status',
  'project',
  'deliverable',
  'dueDate',
  'assignee',
  'duration',
  'account',
  'createdAt',
  'actions',
]

export const TASK_COLUMN_DEFAULT_ORDER_NO_PROJECT: string[] = TASK_COLUMN_DEFAULT_ORDER.filter(
  (id) => id !== 'project',
)
