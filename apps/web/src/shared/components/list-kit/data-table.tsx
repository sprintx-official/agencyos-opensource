import { useMemo, useRef, useState } from 'react'
import {
  getCoreRowModel,
  useReactTable,
  type ColumnOrderState,
  type VisibilityState,
} from '@tanstack/react-table'
import { Spinner } from '@/shared/components/spinner'
import { useTableColumnMenu } from './use-table-column-menu'
import { useTableKeyboard } from './use-table-keyboard'
import { DataTableGroupRow } from './data-table-group-row'
import { GUTTER_WIDTH } from './data-table-gutter'
import { DataTableHeader } from './data-table-header'
import { DataTableRow } from './data-table-row'
import { useGridNavigation } from './use-grid-navigation'
import {
  useStaticDataTablePrefs,
  usePersistedDataTablePrefs,
  type DataTablePrefsState,
} from './use-data-table-prefs'
import type { DataTableProps } from './data-table-types'

export function DataTable<T>(props: DataTableProps<T>) {
  if (props.columnPreferences) {
    return <DataTableWithPersistedPrefs {...props} columnPreferences={props.columnPreferences} />
  }
  return <DataTableWithStaticPrefs {...props} />
}

function DataTableWithStaticPrefs<T>(props: DataTableProps<T>) {
  const prefsState = useStaticDataTablePrefs(props.columns)
  return <DataTableView {...props} prefsState={prefsState} />
}

function DataTableWithPersistedPrefs<T>(
  props: DataTableProps<T> & {
    columnPreferences: NonNullable<DataTableProps<T>['columnPreferences']>
  },
) {
  const prefsState = usePersistedDataTablePrefs(props.columns, props.columnPreferences)
  return <DataTableView {...props} prefsState={prefsState} />
}

interface ViewProps<T> extends DataTableProps<T> {
  prefsState: DataTablePrefsState
}

function DataTableView<T>({
  data,
  columns,
  getRowId,
  isLoading,
  emptyMessage = 'No results',
  emptySubMessage,
  selection,
  sort,
  renderRowContextMenu,
  onRowPeek,
  onRowClick,
  rowNumbers,
  columnGroups,
  editing,
  keyboardNavigation = false,
  headerAccessory,
  rowPaddingX = 0,
  rowClassName,
  className,
  tableRef,
  prefsState,
}: ViewProps<T>) {
  const { prefs, setOrder, setWidth, canReorder } = prefsState

  const [contextMenu, setContextMenu] = useState<{
    row: T
    position: { x: number; y: number }
  } | null>(null)

  const rootRef = useRef<HTMLDivElement>(null)

  const visibility = useMemo<VisibilityState>(() => {
    const map: VisibilityState = {}
    for (const p of prefs) map[p.id] = p.visible
    return map
  }, [prefs])

  const orderState = useMemo<ColumnOrderState>(() => prefs.map((p) => p.id), [prefs])

  const sizing = useMemo(() => {
    const out: Record<string, number> = {}
    for (const p of prefs) if (p.width) out[p.id] = p.width
    return out
  }, [prefs])

  const table = useReactTable({
    data,
    columns,
    getRowId: (row) => getRowId(row),
    getCoreRowModel: getCoreRowModel(),
    state: {
      columnVisibility: visibility,
      columnOrder: orderState,
      columnSizing: sizing,
    },
    onColumnSizingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sizing) : updater
      for (const [id, w] of Object.entries(next)) {
        const prev = prefs.find((p) => p.id === id)
        if (prev && prev.width !== w) setWidth(id, w)
      }
    },
    columnResizeMode: 'onChange',
    enableColumnResizing: true,
  })

  const rowIds = useMemo(() => data.map((row) => getRowId(row)), [data, getRowId])
  const rowsById = useMemo(() => {
    const map = new Map<string, T>()
    for (const row of data) map.set(getRowId(row), row)
    return map
  }, [data, getRowId])
  const columnIds = useMemo(() => prefs.filter((p) => p.visible).map((p) => p.id), [prefs])

  const nav = useGridNavigation({
    rowIds,
    columnIds,
    isEditable: (rowId, columnId) => {
      const row = rowsById.get(rowId)
      return Boolean(row && editing?.isEditable(row, columnId))
    },
    enabled: Boolean(editing || keyboardNavigation),
  })

  const onKeyDown = useTableKeyboard(nav, rowIds, columnIds, keyboardNavigation && !editing)
  const columnMenu = useTableColumnMenu(table, prefsState, rootRef, sort)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Spinner className="h-6 w-6 text-muted" />
      </div>
    )
  }

  const visibleColumns = table.getVisibleLeafColumns()
  const gutterWidth = rowNumbers ? GUTTER_WIDTH : selection ? 32 : 0
  const totalMinWidth =
    visibleColumns.reduce((sum, c) => sum + c.getSize(), 0) + gutterWidth + rowPaddingX * 2
  const allSelected =
    selection && data.length > 0 && data.every((row) => selection.ids.has(getRowId(row)))
  const hasGroups = Boolean(columnGroups && columnGroups.length > 0)
  const pinnedOffsets = new Map<string, number>()
  let pinnedLeft = gutterWidth
  for (const column of visibleColumns) {
    if (columnMenu.pinnedIds.has(column.id)) {
      pinnedOffsets.set(column.id, pinnedLeft)
      pinnedLeft += column.getSize()
    }
  }

  function handleColumnDragStart(e: React.DragEvent, columnId: string) {
    e.dataTransfer.setData('text/column-id', columnId)
    e.dataTransfer.effectAllowed = 'move'
  }

  function handleColumnDragOver(e: React.DragEvent) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  function handleColumnDrop(e: React.DragEvent, targetId: string) {
    e.preventDefault()
    const dragged = e.dataTransfer.getData('text/column-id')
    if (!dragged || dragged === targetId) return
    const ids = prefs.map((p) => p.id)
    const from = ids.indexOf(dragged)
    const to = ids.indexOf(targetId)
    if (from < 0 || to < 0) return
    ids.splice(to, 0, ids.splice(from, 1)[0]!)
    setOrder(ids)
  }

  return (
    <>
      <div
        ref={(node) => {
          rootRef.current = node
          if (typeof tableRef === 'function') tableRef(node)
          else if (tableRef) tableRef.current = node
        }}
        role="grid"
        aria-label="Data table"
        tabIndex={editing || keyboardNavigation ? 0 : undefined}
        onFocusCapture={
          editing || keyboardNavigation
            ? (e) => {
                const target = e.target as HTMLElement
                const cell = target.closest<HTMLElement>('[data-cell-id]')
                if (cell && e.currentTarget.contains(cell)) {
                  const rowId = cell.dataset.rowId!
                  const columnId = cell.dataset.columnId!
                  if (nav.activeCell?.rowId !== rowId || nav.activeCell?.columnId !== columnId)
                    nav.setActive({ rowId, columnId })
                } else if (
                  target === e.currentTarget &&
                  !nav.activeCell &&
                  rowIds[0] &&
                  columnIds[0]
                ) {
                  nav.setActive({ rowId: rowIds[0], columnId: columnIds[0] })
                  const firstCell = e.currentTarget.querySelector<HTMLElement>('[data-cell-id]')
                  queueMicrotask(() => firstCell?.focus())
                }
              }
            : undefined
        }
        onKeyDown={editing || keyboardNavigation ? onKeyDown : undefined}
        className={`bg-white border border-border rounded-lg overflow-auto flex-1 min-h-0 ${
          className ?? ''
        }`}
      >
        <div style={{ minWidth: totalMinWidth }}>
          {hasGroups && (
            <DataTableGroupRow
              table={table}
              groups={columnGroups ?? []}
              rowPaddingX={rowPaddingX}
              gutterWidth={gutterWidth}
            />
          )}

          <DataTableHeader
            table={table}
            rowPaddingX={rowPaddingX}
            stickyTop={hasGroups ? 26 : 0}
            sort={sort}
            rowNumbers={rowNumbers}
            selection={
              selection
                ? { allSelected: Boolean(allSelected), onToggleAll: selection.onToggleAll }
                : undefined
            }
            canReorder={canReorder}
            pinnedOffsets={pinnedOffsets}
            onColumnDragStart={handleColumnDragStart}
            onColumnDragOver={handleColumnDragOver}
            onColumnDrop={handleColumnDrop}
            onHeaderContextMenu={columnMenu.openMenu}
          />

          {headerAccessory}

          {data.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted">
              <p className="text-lg font-medium">{emptyMessage}</p>
              {emptySubMessage && <p className="text-sm mt-1">{emptySubMessage}</p>}
            </div>
          ) : (
            table.getRowModel().rows.map((row, index) => {
              const original = row.original
              const id = getRowId(original)
              return (
                <DataTableRow<T>
                  key={row.id}
                  row={row}
                  rowId={id}
                  rowPaddingX={rowPaddingX}
                  rowClassName={rowClassName?.(original)}
                  rowNumber={rowNumbers ? index + 1 : undefined}
                  pinnedOffsets={pinnedOffsets}
                  activeColumnId={nav.activeCell?.rowId === id ? nav.activeCell.columnId : null}
                  editingColumnId={nav.editingCell?.rowId === id ? nav.editingCell.columnId : null}
                  renderEditor={
                    editing
                      ? (columnId) =>
                          editing.renderEditor({ row: original, columnId, close: nav.endEdit })
                      : undefined
                  }
                  onActivateCell={
                    editing || keyboardNavigation
                      ? (columnId) => nav.setActive({ rowId: id, columnId })
                      : undefined
                  }
                  onBeginEditCell={
                    editing ? (columnId) => nav.beginEdit({ rowId: id, columnId }) : undefined
                  }
                  selection={
                    selection
                      ? {
                          selected: selection.ids.has(id),
                          onToggle: () => selection.onToggle(id),
                        }
                      : undefined
                  }
                  onContextMenu={
                    renderRowContextMenu
                      ? (e) => {
                          e.preventDefault()
                          setContextMenu({
                            row: original,
                            position: { x: e.clientX, y: e.clientY },
                          })
                        }
                      : undefined
                  }
                  onPeek={onRowPeek ? () => onRowPeek(original) : undefined}
                  onClick={onRowClick ? () => onRowClick(original) : undefined}
                />
              )
            })
          )}
        </div>
      </div>

      {contextMenu &&
        renderRowContextMenu?.(contextMenu.row, contextMenu.position, () => setContextMenu(null))}

      {columnMenu.menu}
    </>
  )
}
