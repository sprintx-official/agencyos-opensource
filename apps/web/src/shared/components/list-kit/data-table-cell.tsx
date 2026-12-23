import { flexRender, type Cell } from '@tanstack/react-table'
import type { ReactNode } from 'react'
import { Expand } from 'lucide-react'
import { CELL_BORDER, PINNED_CELL } from './data-table-gutter'

interface DataTableCellProps<T> {
  cell: Cell<T, unknown>
  rowId: string
  pinned: boolean
  pinnedLeft?: number
  active: boolean
  editor: ReactNode | null
  onActivate?: () => void
  onBeginEdit?: () => void
  onPeek?: () => void
}

export function DataTableCell<T>({
  cell,
  rowId,
  pinned,
  pinnedLeft,
  active,
  editor,
  onActivate,
  onBeginEdit,
  onPeek,
}: DataTableCellProps<T>) {
  const meta = cell.column.columnDef.meta

  return (
    <div
      data-cell-id={`${rowId}:${cell.column.id}`}
      data-column-id={cell.column.id}
      data-row-id={rowId}
      role="gridcell"
      aria-selected={onActivate ? active : undefined}
      tabIndex={onActivate ? -1 : undefined}
      {...(active ? { 'data-active-cell': true } : {})}
      className={`relative flex items-center px-2 py-1 min-h-8 text-sm leading-5 min-w-0 overflow-hidden ${CELL_BORDER} ${
        pinned ? PINNED_CELL : ''
      } ${meta?.align === 'right' ? 'justify-end' : ''} ${
        active ? 'outline outline-2 -outline-offset-2 outline-ink/70 z-10' : ''
      }`}
      style={{
        width: cell.column.getSize(),
        flexShrink: 0,
        ...(pinned ? { position: 'sticky', left: pinnedLeft ?? 0 } : {}),
        ...(onPeek ? { paddingRight: 28 } : {}),
      }}
      onClickCapture={(e) => {
        if (!editor && !(e.target as HTMLElement).closest('input, textarea, select')) onActivate?.()
      }}
      onClick={(e) => {
        if (!onActivate || editor) return
        e.stopPropagation()
        if (
          !(e.target as HTMLElement).closest('button, a, input, textarea, select, [role="button"]')
        )
          e.currentTarget.focus()
      }}
      onDoubleClick={onBeginEdit}
    >
      {editor ?? flexRender(cell.column.columnDef.cell, cell.getContext())}
      {onPeek && !editor && (
        <button
          type="button"
          data-row-peek
          aria-label="Open row details"
          onClick={(e) => {
            e.stopPropagation()
            onPeek()
          }}
          className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded border border-border bg-white text-muted opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 focus:opacity-100 hover:text-ink"
        >
          <Expand size={12} />
        </button>
      )}
    </div>
  )
}
