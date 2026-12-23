import type { ColumnDef } from '@tanstack/react-table'
import type { DeliverableListRow, ViewKey } from '@agencyos/types'
import { DataTable } from '@/shared/components/list-kit'
import { DELIVERABLE_COLUMN_DEFAULT_ORDER } from './column-meta'

interface Props {
  rows: DeliverableListRow[]
  columns: ColumnDef<DeliverableListRow>[]
  isLoading: boolean
  sort: string
  order: 'asc' | 'desc'
  onSort: (col: string) => void
  viewKey?: ViewKey
}

export function DeliverablesTable({
  rows,
  columns,
  isLoading,
  sort,
  order,
  onSort,
  viewKey = 'deliverables.list',
}: Props) {
  return (
    <DataTable<DeliverableListRow>
      data={rows}
      columns={columns as ColumnDef<DeliverableListRow, unknown>[]}
      getRowId={(row) => row.id}
      isLoading={isLoading}
      keyboardNavigation
      rowNumbers
      emptyMessage="No deliverables match your filters"
      emptySubMessage="Try adjusting your search or filters"
      columnPreferences={{ viewKey, defaultOrder: DELIVERABLE_COLUMN_DEFAULT_ORDER }}
      sort={{ by: sort, order, onSort }}
    />
  )
}
