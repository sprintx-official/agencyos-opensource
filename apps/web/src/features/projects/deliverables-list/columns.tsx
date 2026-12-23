import type { ColumnDef } from '@tanstack/react-table'
import { Link } from 'react-router'
import type { DeliverableListRow, User } from '@agencyos/types'
import { EditableTextCell, EditableNumberCell, EditableDateCell } from './cells'
import { SelectCell, UserSelectCell } from './select-cells'
import { STATUS_OPTIONS, ORDER_TYPE_OPTIONS } from './constants'
import { buildExtraColumns } from './columns-extra'
import type { DeliverableColumnMeta } from './column-meta'
import { formatHoursDuration } from '@/shared/lib/format'

interface DeliverableColumnContext {
  onFieldUpdate: (id: string, projectId: string, data: Record<string, unknown>) => Promise<void>
  getUsers: () => User[]
}

function m(meta: DeliverableColumnMeta): DeliverableColumnMeta {
  return meta
}

export function buildDeliverableColumns(
  ctx: DeliverableColumnContext,
): ColumnDef<DeliverableListRow>[] {
  const save = (row: DeliverableListRow, data: Record<string, unknown>) =>
    ctx.onFieldUpdate(row.id, row.projectId, data)

  const core: ColumnDef<DeliverableListRow>[] = [
    {
      id: 'project',
      header: 'Project',
      size: 200,
      enableHiding: false,
      meta: m({ label: 'Project', defaultVisible: true, defaultWidth: 200, sortKey: 'project' }),
      cell: ({ row }) => (
        <Link
          to={`/projects/${row.original.project.id}`}
          className="text-sm text-ink hover:underline truncate block"
        >
          {row.original.project.name}
        </Link>
      ),
    },
    {
      id: 'name',
      header: 'Deliverable',
      size: 240,
      meta: m({ label: 'Deliverable', defaultVisible: true, defaultWidth: 240, sortKey: 'name' }),
      cell: ({ row }) => (
        <EditableTextCell
          value={row.original.name}
          onSave={(v) => save(row.original, { name: v ?? '' })}
        />
      ),
    },
    {
      id: 'status',
      header: 'Status',
      size: 130,
      meta: m({ label: 'Status', defaultVisible: true, defaultWidth: 130, sortKey: 'status' }),
      cell: ({ row }) => (
        <SelectCell
          value={row.original.status}
          options={STATUS_OPTIONS}
          onSave={(v) => save(row.original, { status: v })}
        />
      ),
    },
    {
      id: 'assignee',
      header: 'Assignee',
      size: 150,
      meta: m({ label: 'Assignee', defaultVisible: true, defaultWidth: 150, sortKey: 'assignee' }),
      cell: ({ row }) => (
        <UserSelectCell
          value={row.original.assignedTo}
          getUsers={ctx.getUsers}
          onSave={(v) => save(row.original, { assignedToId: v })}
        />
      ),
    },
    {
      id: 'internalDeadline',
      header: 'Internal Deadline',
      size: 130,
      meta: m({
        label: 'Internal Deadline',
        defaultVisible: true,
        defaultWidth: 130,
        sortKey: 'internalDeadline',
      }),
      cell: ({ row }) => (
        <EditableDateCell
          value={row.original.internalDeadline}
          onSave={(v) => save(row.original, { internalDeadline: v })}
        />
      ),
    },
    {
      id: 'realDeadline',
      header: 'Real Deadline',
      size: 130,
      meta: m({
        label: 'Real Deadline',
        defaultVisible: true,
        defaultWidth: 130,
        sortKey: 'realDeadline',
      }),
      cell: ({ row }) => (
        <EditableDateCell
          value={row.original.realDeadline}
          onSave={(v) => save(row.original, { realDeadline: v })}
        />
      ),
    },
    {
      id: 'budget',
      header: 'Budget',
      size: 110,
      meta: m({ label: 'Budget', defaultVisible: true, defaultWidth: 110, sortKey: 'budget' }),
      cell: ({ row }) => (
        <EditableNumberCell
          value={row.original.budget}
          prefix="$"
          mask
          onSave={(v) => save(row.original, { budget: v })}
        />
      ),
    },
    {
      id: 'budgetUsed',
      header: 'Budget Used',
      size: 110,
      meta: m({ label: 'Budget Used', defaultVisible: true, defaultWidth: 110 }),
      cell: ({ row }) => (
        <span className="block text-sm text-ink tabular-nums">
          {formatHoursDuration(row.original.trackedTaskHours)}
        </span>
      ),
    },
    {
      id: 'orderType',
      header: 'Order Type',
      size: 110,
      meta: m({ label: 'Order Type', defaultVisible: true, defaultWidth: 110 }),
      cell: ({ row }) => (
        <SelectCell
          value={row.original.orderType}
          options={ORDER_TYPE_OPTIONS}
          onSave={(v) => save(row.original, { orderType: v })}
        />
      ),
    },
  ]

  return [...core, ...buildExtraColumns(save)]
}
