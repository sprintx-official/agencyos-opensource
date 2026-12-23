import type { Row } from '@tanstack/react-table'
import type { ReactNode } from 'react'
import { DataTableCell } from './data-table-cell'
import { CELL_BORDER, GUTTER_CELL, GUTTER_WIDTH } from './data-table-gutter'

interface DataTableRowProps<T> {
  row: Row<T>
  rowId: string
  rowPaddingX: number
  rowClassName?: string
  rowNumber?: number
  pinnedOffsets: Map<string, number>
  selection?: { selected: boolean; onToggle: () => void; ariaLabel?: string }
  activeColumnId?: string | null
  editingColumnId?: string | null
  renderEditor?: (columnId: string) => ReactNode
  onActivateCell?: (columnId: string) => void
  onBeginEditCell?: (columnId: string) => void
  onContextMenu?: (e: React.MouseEvent) => void
  onPeek?: () => void
  onClick?: () => void
}

export function DataTableRow<T>({
  row,
  rowId,
  rowPaddingX,
  rowClassName,
  rowNumber,
  pinnedOffsets,
  selection,
  activeColumnId,
  editingColumnId,
  renderEditor,
  onActivateCell,
  onBeginEditCell,
  onContextMenu,
  onPeek,
  onClick,
}: DataTableRowProps<T>) {
  const numbered = rowNumber !== undefined
  const baseBackground = rowClassName && /(^|\s)bg-/.test(rowClassName) ? '' : 'bg-white'

  return (
    <div
      role="row"
      aria-selected={selection?.selected}
      className={`group/row flex items-stretch border-b border-border ${selection?.selected ? 'bg-[#efefec] hover:bg-[#e9e9e6]' : `${baseBackground} hover:bg-[#f5f5f3]`} ${
        rowClassName ?? ''
      }`}
      style={{ paddingLeft: rowPaddingX, paddingRight: rowPaddingX }}
      onContextMenu={onContextMenu}
      onClick={onClick}
      tabIndex={onPeek ? 0 : undefined}
      onKeyDown={
        onPeek
          ? (e) => {
              if (
                !e.defaultPrevented &&
                e.key === ' ' &&
                e.target === e.currentTarget &&
                !(e.target instanceof HTMLInputElement) &&
                !(e.target instanceof HTMLTextAreaElement) &&
                !(e.target instanceof HTMLSelectElement) &&
                !(e.target as HTMLElement).isContentEditable
              ) {
                e.preventDefault()
                onPeek()
              }
            }
          : undefined
      }
    >
      {(selection || numbered) && (
        <div
          className={`${GUTTER_CELL} ${CELL_BORDER}`}
          style={{ width: numbered ? GUTTER_WIDTH : 32 }}
        >
          {numbered && !selection?.selected && (
            <span
              data-row-number
              className={selection ? 'group-hover/row:hidden group-focus-within/row:hidden' : ''}
            >
              {rowNumber}
            </span>
          )}
          {selection && (
            <input
              type="checkbox"
              checked={selection.selected}
              onChange={selection.onToggle}
              onClick={(e) => e.stopPropagation()}
              className={`cursor-pointer ${
                numbered && !selection.selected
                  ? 'opacity-0 absolute group-hover/row:opacity-100 group-focus-within/row:opacity-100 focus:opacity-100'
                  : ''
              }`}
              aria-label={selection.ariaLabel ?? `Select row ${rowNumber ?? rowId}`}
            />
          )}
        </div>
      )}
      {row.getVisibleCells().map((cell, index) => (
        <DataTableCell<T>
          key={cell.id}
          cell={cell}
          rowId={rowId}
          pinned={pinnedOffsets.has(cell.column.id)}
          pinnedLeft={pinnedOffsets.get(cell.column.id)}
          onPeek={index === 0 ? onPeek : undefined}
          active={activeColumnId === cell.column.id}
          editor={
            editingColumnId === cell.column.id ? (renderEditor?.(cell.column.id) ?? null) : null
          }
          onActivate={onActivateCell ? () => onActivateCell(cell.column.id) : undefined}
          onBeginEdit={onBeginEditCell ? () => onBeginEditCell(cell.column.id) : undefined}
        />
      ))}
    </div>
  )
}
