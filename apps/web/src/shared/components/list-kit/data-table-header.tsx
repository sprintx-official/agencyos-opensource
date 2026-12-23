import { flexRender, type Table } from '@tanstack/react-table'
import { ChevronDown } from 'lucide-react'
import { CELL_BORDER, GUTTER_WIDTH, PINNED_HEADER } from './data-table-gutter'
import type { DataTableSort } from './data-table-types'

interface DataTableHeaderProps<T> {
  table: Table<T>
  rowPaddingX: number
  sort?: DataTableSort
  selection?: { allSelected: boolean; onToggleAll: () => void }
  rowNumbers?: boolean
  stickyTop?: number
  canReorder: boolean
  pinnedOffsets: Map<string, number>
  onColumnDragStart: (e: React.DragEvent, columnId: string) => void
  onColumnDragOver: (e: React.DragEvent) => void
  onColumnDrop: (e: React.DragEvent, targetId: string) => void
  onHeaderContextMenu?: (e: React.MouseEvent, columnId: string) => void
}

export function DataTableHeader<T>({
  table,
  rowPaddingX,
  sort,
  selection,
  rowNumbers,
  stickyTop = 0,
  canReorder,
  pinnedOffsets,
  onColumnDragStart,
  onColumnDragOver,
  onColumnDrop,
  onHeaderContextMenu,
}: DataTableHeaderProps<T>) {
  return (
    <div
      role="row"
      className="sticky z-10 bg-surface flex items-stretch border-b border-border"
      style={{ top: stickyTop, paddingLeft: rowPaddingX, paddingRight: rowPaddingX }}
    >
      {(selection || rowNumbers) && (
        <div
          className={`sticky left-0 z-20 flex shrink-0 items-center justify-center bg-surface ${CELL_BORDER}`}
          style={{ width: rowNumbers ? GUTTER_WIDTH : 32 }}
        >
          {selection && (
            <input
              type="checkbox"
              checked={selection.allSelected}
              onChange={selection.onToggleAll}
              className="cursor-pointer"
              aria-label="Select all"
            />
          )}
        </div>
      )}
      {table.getHeaderGroups().map((hg) =>
        hg.headers.map((header) => {
          const meta = header.column.columnDef.meta
          const sortKey = meta?.sortKey
          const sortable = Boolean(sortKey && sort)
          const isSorted = sortable && sort?.by === sortKey
          return (
            <div
              key={header.id}
              role="columnheader"
              data-column-id={header.column.id}
              onDragOver={canReorder ? onColumnDragOver : undefined}
              onDrop={canReorder ? (e) => onColumnDrop(e, header.column.id) : undefined}
              onContextMenu={
                onHeaderContextMenu ? (e) => onHeaderContextMenu(e, header.column.id) : undefined
              }
              className={`group/header relative flex items-center text-xs text-muted font-medium select-none ${CELL_BORDER} ${
                pinnedOffsets.has(header.column.id) ? PINNED_HEADER : ''
              }`}
              style={{
                width: header.getSize(),
                flexShrink: 0,
                ...(pinnedOffsets.has(header.column.id)
                  ? { position: 'sticky', left: pinnedOffsets.get(header.column.id) }
                  : {}),
              }}
            >
              {/* Drag lives on this inner element, not the cell, so a mousedown on the
                  resize handle can't start a column drag instead of a resize. */}
              <div
                data-header-label
                draggable={canReorder}
                onDragStart={canReorder ? (e) => onColumnDragStart(e, header.column.id) : undefined}
                className={`flex min-w-0 flex-1 items-center px-2 py-2 h-8 ${
                  meta?.align === 'right' ? 'justify-end' : ''
                } ${canReorder ? 'cursor-grab active:cursor-grabbing' : ''}`}
              >
                {sortable && sortKey ? (
                  <button
                    type="button"
                    onClick={() => sort?.onSort(sortKey)}
                    className="cursor-pointer text-left flex items-center gap-1 truncate"
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {isSorted ? (sort?.order === 'asc' ? '↑' : '↓') : ''}
                  </button>
                ) : (
                  <span className="truncate">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </span>
                )}
              </div>
              {onHeaderContextMenu && (
                <button
                  type="button"
                  data-column-menu
                  aria-label={`${meta?.label ?? header.column.id} column options`}
                  aria-haspopup="dialog"
                  onClick={(e) => onHeaderContextMenu(e, header.column.id)}
                  className="mr-2 p-1 shrink-0 rounded text-muted opacity-0 group-hover/header:opacity-100 group-focus-within/header:opacity-100 focus-visible:opacity-100 hover:bg-ink/5 hover:text-ink focus-visible:outline focus-visible:outline-ink"
                >
                  <ChevronDown size={12} />
                </button>
              )}
              {header.column.getCanResize() && (
                <div
                  data-resize-handle
                  draggable={false}
                  onMouseDown={header.getResizeHandler()}
                  onTouchStart={header.getResizeHandler()}
                  onClick={(e) => e.stopPropagation()}
                  onDragStart={(e) => e.preventDefault()}
                  className={`absolute right-0 top-0 h-full w-1.5 cursor-col-resize select-none touch-none hover:bg-ink/20 ${
                    header.column.getIsResizing() ? 'bg-ink/40' : ''
                  }`}
                />
              )}
            </div>
          )
        }),
      )}
    </div>
  )
}
