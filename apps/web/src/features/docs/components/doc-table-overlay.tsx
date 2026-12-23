import { useEffect, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import type { Editor } from '@tiptap/react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { getColumnActions, getRowActions, type TableMenuItem } from './doc-table-menu-actions'

interface HandlePos {
  top: number
  left: number
}

interface Anchors {
  row: HandlePos | null
  col: HandlePos | null
}

const EMPTY: Anchors = { row: null, col: null }

interface DocTableOverlayProps {
  editor: Editor | null
}

export function DocTableOverlay({ editor }: DocTableOverlayProps) {
  const createPortal = useModalPortal()
  const portalRef = useRef<HTMLDivElement>(null)
  const [anchors, setAnchors] = useState<Anchors>(EMPTY)
  const [openMenu, setOpenMenu] = useState<'row' | 'col' | null>(null)

  useEffect(() => {
    if (!editor) return

    const compute = () => {
      if (editor.isDestroyed || !editor.isEditable) {
        setAnchors(EMPTY)
        return
      }
      const $from = editor.state.selection.$from
      let cellPos = -1
      for (let depth = $from.depth; depth > 0; depth--) {
        const name = $from.node(depth).type.name
        if (name === 'tableCell' || name === 'tableHeader') {
          cellPos = $from.before(depth)
          break
        }
      }
      if (cellPos === -1) {
        setAnchors(EMPTY)
        return
      }
      const cellDOM = editor.view.nodeDOM(cellPos) as HTMLElement | null
      const tableDOM = cellDOM?.closest('table') as HTMLElement | null
      if (!cellDOM || !tableDOM) {
        setAnchors(EMPTY)
        return
      }
      const cellRect = cellDOM.getBoundingClientRect()
      const tableRect = tableDOM.getBoundingClientRect()
      setAnchors({
        row: {
          top: cellRect.top + cellRect.height / 2,
          left: tableRect.left,
        },
        col: {
          top: tableRect.top,
          left: cellRect.left + cellRect.width / 2,
        },
      })
    }

    let raf = 0
    const schedule = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(compute)
    }

    compute()
    editor.on('selectionUpdate', schedule)
    editor.on('transaction', schedule)
    window.addEventListener('resize', schedule)
    window.addEventListener('scroll', schedule, true)

    return () => {
      cancelAnimationFrame(raf)
      editor.off('selectionUpdate', schedule)
      editor.off('transaction', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('scroll', schedule, true)
    }
  }, [editor])

  useEffect(() => {
    if (!anchors.row && !anchors.col) setOpenMenu(null)
  }, [anchors])

  useEffect(() => {
    if (!openMenu) return
    const onMouseDown = (e: MouseEvent) => {
      if (!portalRef.current?.contains(e.target as Node)) setOpenMenu(null)
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null)
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [openMenu])

  if (!editor) return null

  const activeHandle = openMenu === 'row' ? anchors.row : openMenu === 'col' ? anchors.col : null
  const activeItems: TableMenuItem[] | null =
    openMenu === 'row'
      ? getRowActions(editor)
      : openMenu === 'col'
        ? getColumnActions(editor)
        : null

  return createPortal(
    <div ref={portalRef} className="contents">
      {anchors.row && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenMenu(openMenu === 'row' ? null : 'row')}
          aria-label="Row options"
          title="Row options"
          style={{
            top: anchors.row.top,
            left: anchors.row.left,
            transform: 'translate(calc(-100% - 6px), -50%)',
          }}
          className="fixed z-40 flex h-5 w-4 items-center justify-center rounded border border-border bg-white text-muted shadow-sm transition-colors hover:bg-warm hover:text-ink"
        >
          <DragDots orientation="vertical" />
        </button>
      )}
      {anchors.col && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpenMenu(openMenu === 'col' ? null : 'col')}
          aria-label="Column options"
          title="Column options"
          style={{
            top: anchors.col.top,
            left: anchors.col.left,
            transform: 'translate(-50%, calc(-100% - 6px))',
          }}
          className="fixed z-40 flex h-4 w-5 items-center justify-center rounded border border-border bg-white text-muted shadow-sm transition-colors hover:bg-warm hover:text-ink"
        >
          <DragDots orientation="horizontal" />
        </button>
      )}
      {activeHandle && activeItems && (
        <TableHandleMenu
          items={activeItems}
          anchorTop={activeHandle.top + 14}
          anchorLeft={activeHandle.left + 4}
          onSelect={() => setOpenMenu(null)}
        />
      )}
    </div>,
    document.body,
  )
}

interface TableHandleMenuProps {
  items: TableMenuItem[]
  anchorTop: number
  anchorLeft: number
  onSelect: () => void
}

function TableHandleMenu({ items, anchorTop, anchorLeft, onSelect }: TableHandleMenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, { x: anchorLeft, y: anchorTop })
  return (
    <div
      ref={ref}
      className="fixed z-50 w-44 rounded-lg border border-border bg-white py-1 shadow-md"
      style={{ top: adjusted?.top ?? anchorTop, left: adjusted?.left ?? anchorLeft }}
      role="menu"
    >
      {items.map((item, i) => {
        if (item.kind === 'divider') {
          return <div key={`d-${i}`} className="my-1 border-t border-border" />
        }
        return (
          <button
            key={item.label}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              item.run()
              onSelect()
            }}
            className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
              item.danger ? 'text-red-600 hover:bg-red-50' : 'text-ink hover:bg-warm'
            }`}
          >
            <span className={item.danger ? 'text-red-600' : 'text-muted'}>{item.icon}</span>
            {item.label}
          </button>
        )
      })}
    </div>
  )
}

function DragDots({ orientation }: { orientation: 'vertical' | 'horizontal' }) {
  if (orientation === 'horizontal') {
    return (
      <svg width="10" height="6" viewBox="0 0 10 6" fill="currentColor" aria-hidden="true">
        <circle cx="2" cy="2" r="0.9" />
        <circle cx="5" cy="2" r="0.9" />
        <circle cx="8" cy="2" r="0.9" />
        <circle cx="2" cy="4" r="0.9" />
        <circle cx="5" cy="4" r="0.9" />
        <circle cx="8" cy="4" r="0.9" />
      </svg>
    )
  }
  return (
    <svg width="6" height="10" viewBox="0 0 6 10" fill="currentColor" aria-hidden="true">
      <circle cx="2" cy="2" r="0.9" />
      <circle cx="4" cy="2" r="0.9" />
      <circle cx="2" cy="5" r="0.9" />
      <circle cx="4" cy="5" r="0.9" />
      <circle cx="2" cy="8" r="0.9" />
      <circle cx="4" cy="8" r="0.9" />
    </svg>
  )
}
