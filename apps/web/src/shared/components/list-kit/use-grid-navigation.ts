import { useCallback, useMemo, useState } from 'react'

interface ActiveCell {
  rowId: string
  columnId: string
}

export interface GridNavigation {
  activeCell: ActiveCell | null
  editingCell: ActiveCell | null
  setActive: (cell: ActiveCell | null) => void
  beginEdit: (cell: ActiveCell) => void
  endEdit: () => void
  onKeyDown: (e: React.KeyboardEvent) => void
}

interface Args {
  rowIds: string[]
  columnIds: string[]
  isEditable: (rowId: string, columnId: string) => boolean
  enabled: boolean
}

const step = (list: string[], current: string, delta: number) => {
  const index = list.indexOf(current)
  if (index < 0) return current
  const next = index + delta
  if (next < 0 || next >= list.length) return current
  return list[next] as string
}

export function useGridNavigation({
  rowIds,
  columnIds,
  isEditable,
  enabled,
}: Args): GridNavigation {
  const [activeCell, setActiveCell] = useState<ActiveCell | null>(null)
  const [editingCell, setEditingCell] = useState<ActiveCell | null>(null)

  const setActive = useCallback(
    (cell: ActiveCell | null) => {
      if (!enabled) return
      setActiveCell(cell)
      setEditingCell(null)
    },
    [enabled],
  )

  const beginEdit = useCallback(
    (cell: ActiveCell) => {
      if (!enabled || !isEditable(cell.rowId, cell.columnId)) return
      setActiveCell(cell)
      setEditingCell(cell)
    },
    [enabled, isEditable],
  )

  const endEdit = useCallback(() => setEditingCell(null), [])

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!enabled) return

      if (editingCell) {
        if (e.key === 'Escape') {
          e.preventDefault()
          setEditingCell(null)
        }
        return
      }

      const cell = activeCell
      if (!cell) return

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveCell({ ...cell, rowId: step(rowIds, cell.rowId, e.key === 'ArrowDown' ? 1 : -1) })
        return
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Tab') {
        const forward = e.key !== 'ArrowLeft' && !(e.key === 'Tab' && e.shiftKey)
        e.preventDefault()
        setActiveCell({ ...cell, columnId: step(columnIds, cell.columnId, forward ? 1 : -1) })
        return
      }

      if (e.key === 'Enter') {
        e.preventDefault()
        if (isEditable(cell.rowId, cell.columnId)) setEditingCell(cell)
      }
    },
    [enabled, editingCell, activeCell, rowIds, columnIds, isEditable],
  )

  return useMemo(
    () => ({ activeCell, editingCell, setActive, beginEdit, endEdit, onKeyDown }),
    [activeCell, editingCell, setActive, beginEdit, endEdit, onKeyDown],
  )
}
