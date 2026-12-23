import { flexRender, type CellContext, type ColumnDef } from '@tanstack/react-table'
import type { DeliverableInfo, DeliverableListRow, User } from '@agencyos/types'
import type { DataTableColumnMeta } from '@/shared/components/list-kit'
import { buildDeliverableColumns } from '../../deliverables-list/columns'
import { DELIVERABLE_COLUMN_DEFAULT_ORDER } from '../../deliverables-list/column-meta'
import { ActionsCell, EditWrap } from './cells'

function meta(m: DataTableColumnMeta): DataTableColumnMeta {
  return m
}

interface BuildProjectDeliverableColumnsCtx {
  editable: boolean
  onFieldUpdate: (id: string, data: Record<string, unknown>) => Promise<void>
  onEdit: (d: DeliverableInfo) => void
  onDelete: (id: string) => void
  getUsers: () => User[]
}

function renderOriginal(
  cell: ColumnDef<DeliverableListRow>['cell'],
  ctx: CellContext<DeliverableListRow, unknown>,
) {
  if (typeof cell === 'function') return cell(ctx)
  if (cell === undefined) return flexRender(undefined, ctx)
  return cell
}

function wrapCells(
  cols: ColumnDef<DeliverableListRow>[],
  editable: boolean,
): ColumnDef<DeliverableListRow>[] {
  return cols.map((col) => ({
    ...col,
    cell: (cellCtx) =>
      editable ? (
        <EditWrap>{renderOriginal(col.cell, cellCtx)}</EditWrap>
      ) : (
        <div className="pointer-events-none w-full">{renderOriginal(col.cell, cellCtx)}</div>
      ),
  }))
}

export function buildProjectDeliverableColumns(
  ctx: BuildProjectDeliverableColumnsCtx,
): ColumnDef<DeliverableListRow>[] {
  const base = buildDeliverableColumns({
    onFieldUpdate: (id, _projectId, data) => ctx.onFieldUpdate(id, data).then(() => undefined),
    getUsers: ctx.getUsers,
  })

  // We're inside a single project — drop the redundant Project column.
  const filtered = base.filter((c) => c.id !== 'project')

  const wrapped = wrapCells(filtered, ctx.editable)

  if (ctx.editable) {
    wrapped.push({
      id: 'actions',
      header: () => <span className="normal-case">Actions</span>,
      cell: ({ row }) => (
        <ActionsCell deliverable={row.original} onEdit={ctx.onEdit} onDelete={ctx.onDelete} />
      ),
      enableResizing: false,
      meta: meta({ label: 'Actions', defaultVisible: true, defaultWidth: 90 }),
    })
  }

  return wrapped
}

export const PROJECT_DELIVERABLE_COLUMN_DEFAULT_ORDER: string[] = [
  ...DELIVERABLE_COLUMN_DEFAULT_ORDER.filter((id) => id !== 'project'),
  'actions',
]
