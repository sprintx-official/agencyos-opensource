import type { KeyboardEvent } from 'react'
import type { GridNavigation } from './use-grid-navigation'

export function useTableKeyboard(
  nav: GridNavigation,
  rowIds: string[],
  columnIds: string[],
  embedded: boolean,
) {
  return (e: KeyboardEvent<HTMLDivElement>) => {
    const root = e.currentTarget
    const target = e.target as HTMLElement
    const source = target.closest<HTMLElement>('[data-cell-id]')
    const current = nav.activeCell
    if (!current) return
    const focus = (rowId = current.rowId, columnId = current.columnId) => {
      const cell = [...root.querySelectorAll<HTMLElement>('[data-cell-id]')].find(
        (el) => el.dataset.cellId === `${rowId}:${columnId}`,
      )
      cell?.focus({ preventScroll: true })
      cell?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
    if (root.contains(target) && target !== root && !source) return
    if (e.key === 'Escape') {
      nav.endEdit()
      queueMicrotask(() => focus())
      return
    }
    if (!root.contains(target)) return
    if (target !== root && !source) return
    if (
      e.defaultPrevented ||
      target.closest('input, textarea, select, [contenteditable="true"], [role="combobox"]')
    )
      return
    if (nav.editingCell) return
    if (!embedded) {
      nav.onKeyDown(e)
      return
    }
    const row = rowIds.indexOf(current.rowId)
    const col = columnIds.indexOf(current.columnId)
    if (row < 0 || col < 0) return
    let nextRow = row
    let nextCol = col
    if (e.key === 'ArrowDown') nextRow = Math.min(row + 1, rowIds.length - 1)
    else if (e.key === 'ArrowUp') nextRow = Math.max(row - 1, 0)
    else if (e.key === 'ArrowRight') nextCol = Math.min(col + 1, columnIds.length - 1)
    else if (e.key === 'ArrowLeft') nextCol = Math.max(col - 1, 0)
    else if (e.key === 'Tab') {
      const index = row * columnIds.length + col + (e.shiftKey ? -1 : 1)
      if (index < 0 || index >= rowIds.length * columnIds.length) return
      nextRow = Math.floor(index / columnIds.length)
      nextCol = index % columnIds.length
    } else if (e.key === 'Enter') {
      if (target !== source && target.closest('button, a, [role="button"]')) return
      e.preventDefault()
      source
        ?.querySelector<HTMLElement>(
          'button:not([disabled]):not([data-row-peek]), a[href], [role="button"]',
        )
        ?.click()
      return
    } else return
    e.preventDefault()
    const next = { rowId: rowIds[nextRow]!, columnId: columnIds[nextCol]! }
    nav.setActive(next)
    focus(next.rowId, next.columnId)
  }
}
