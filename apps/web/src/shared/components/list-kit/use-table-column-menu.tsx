import { useRef, useState, type MouseEvent, type RefObject } from 'react'
import type { Table } from '@tanstack/react-table'
import { ColumnHeaderMenu } from './column-header-menu'
import { fitColumnWidth } from './fit-column-width'
import type { DataTablePrefsState } from './use-data-table-prefs'
import type { DataTableSort } from './data-table-types'

export function useTableColumnMenu<T>(
  table: Table<T>,
  prefsState: DataTablePrefsState,
  root: RefObject<HTMLDivElement | null>,
  sort?: DataTableSort,
) {
  const [menu, setMenu] = useState<{ columnId: string; position: { x: number; y: number } } | null>(
    null,
  )
  const [pinnedOverride, setPinnedOverride] = useState<Set<string> | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const pinnedIds =
    pinnedOverride ??
    new Set(
      table
        .getAllLeafColumns()
        .filter((c) => c.columnDef.meta?.pinned)
        .map((c) => c.id),
    )
  const { prefs, setOrder, setVisibility, setWidth, showAll, reset, canReorder } = prefsState
  const column = menu ? table.getAllLeafColumns().find((c) => c.id === menu.columnId) : undefined
  const label = column?.columnDef.meta?.label ?? column?.id ?? ''
  const close = () => {
    setMenu(null)
    triggerRef.current?.focus()
  }
  const move = (toStart: boolean) => {
    if (!column) return
    const ids = prefs.map((p) => p.id).filter((id) => id !== column.id)
    setOrder(toStart ? [column.id, ...ids] : [...ids, column.id])
    close()
  }
  return {
    pinnedIds,
    openMenu: (e: MouseEvent, columnId: string) => {
      e.preventDefault()
      e.stopPropagation()
      const rect = e.currentTarget.getBoundingClientRect()
      triggerRef.current = e.currentTarget.matches('button')
        ? (e.currentTarget as HTMLElement)
        : e.currentTarget.querySelector('button[data-column-menu]')
      setMenu({
        columnId,
        position:
          e.type === 'contextmenu'
            ? { x: e.clientX, y: e.clientY }
            : { x: rect.left, y: rect.bottom },
      })
    },
    menu:
      menu && column ? (
        <ColumnHeaderMenu
          key={column.id}
          position={menu.position}
          hideColumnId={column.getCanHide() ? column.id : null}
          hideColumnLabel={label}
          items={prefs.flatMap((p) => {
            const col = table.getAllLeafColumns().find((c) => c.id === p.id)
            return col
              ? [
                  {
                    id: p.id,
                    label: col.columnDef.meta?.label ?? p.id,
                    visible: p.visible,
                    disabled: !col.getCanHide(),
                  },
                ]
              : []
          })}
          onHide={() => {
            setVisibility(column.id, false)
            close()
          }}
          onToggle={(id) => setVisibility(id, !prefs.find((p) => p.id === id)?.visible)}
          onShowAll={() => {
            showAll()
            close()
          }}
          onReset={() => {
            reset()
            setPinnedOverride(null)
            close()
          }}
          onClose={close}
          actions={[
            ...(sort && column.columnDef.meta?.sortKey
              ? [
                  {
                    label: `Sort by ${label}`,
                    run: () => {
                      sort.onSort(column.columnDef.meta!.sortKey!)
                      close()
                    },
                  },
                ]
              : []),
            {
              label: 'Fit to content',
              run: () => {
                if (root.current)
                  setWidth(
                    column.id,
                    fitColumnWidth(
                      root.current,
                      column.id,
                      column.columnDef.minSize ?? 60,
                      column.columnDef.maxSize ?? 800,
                    ),
                  )
                close()
              },
            },
            {
              label: pinnedIds.has(column.id) ? 'Unpin column' : 'Pin column',
              run: () => {
                const next = new Set(pinnedIds)
                if (next.has(column.id)) next.delete(column.id)
                else next.add(column.id)
                setPinnedOverride(next)
                close()
              },
            },
            ...(canReorder
              ? [
                  { label: 'Move to start', run: () => move(true) },
                  { label: 'Move to end', run: () => move(false) },
                ]
              : []),
          ]}
        />
      ) : null,
  }
}
