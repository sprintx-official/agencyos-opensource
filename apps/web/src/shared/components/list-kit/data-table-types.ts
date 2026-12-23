import type { ColumnDef } from '@tanstack/react-table'
import type { ReactNode, Ref } from 'react'
import type { ViewKey } from '@agencyos/types'

export interface DataTableColumnMeta {
  label: string
  defaultVisible: boolean
  defaultWidth: number
  sortKey?: string
}

interface DataTableSelection {
  ids: Set<string>
  onToggle: (id: string) => void
  onToggleAll: () => void
}

export interface DataTableSort {
  by: string
  order: 'asc' | 'desc'
  onSort: (key: string) => void
}

export interface DataTableColumnPreferences {
  viewKey: ViewKey
  defaultOrder: string[]
}

export interface DataTableColumnGroup {
  id: string
  label: string
  columnIds: string[]
}

interface DataTableEditing<T> {
  isEditable: (row: T, columnId: string) => boolean
  renderEditor: (ctx: { row: T; columnId: string; close: () => void }) => ReactNode
}

export interface DataTableProps<T> {
  data: T[]
  // Must be referentially stable, or cells remount on every render. Ellipsized text needs a block element or `min-w-0` flex item, not a bare span.
  columns: ColumnDef<T, unknown>[]
  getRowId: (row: T) => string

  isLoading?: boolean
  emptyMessage?: string
  emptySubMessage?: string

  selection?: DataTableSelection
  columnPreferences?: DataTableColumnPreferences
  sort?: DataTableSort
  renderRowContextMenu?: (row: T, pos: { x: number; y: number }, close: () => void) => ReactNode
  onRowPeek?: (row: T) => void
  onRowClick?: (row: T) => void

  /** Numbers each row in a shared gutter that swaps to the selection checkbox on hover. */
  rowNumbers?: boolean
  columnGroups?: DataTableColumnGroup[]
  /** Supplying this switches on active-cell tracking and keyboard grid navigation. */
  editing?: DataTableEditing<T>
  keyboardNavigation?: boolean
  /** Rendered between the header row and the first body row. */
  headerAccessory?: ReactNode

  rowPaddingX?: number
  rowClassName?: (row: T) => string
  className?: string
  tableRef?: Ref<HTMLDivElement>
}
