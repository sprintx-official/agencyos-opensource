import { useEffect, useRef, Fragment, type ReactNode } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import type { Editor } from '@tiptap/react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { getTableMenuItems } from './doc-table-menu-actions'

interface DocTableContextMenuProps {
  editor: Editor | null
  position: { x: number; y: number } | null
  onClose: () => void
  children?: ReactNode
}

export function DocTableContextMenu({
  editor,
  position,
  onClose,
  children,
}: DocTableContextMenuProps) {
  const createPortal = useModalPortal(() => {
    onClose()
  })
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position ?? null)

  useEffect(() => {
    if (!position) return
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [position, onClose])

  if (!editor?.isEditable || !position) return null

  return createPortal(
    <div
      ref={ref}
      className="fixed z-50 w-44 rounded-lg border border-border bg-white py-1 shadow-md"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
      role="menu"
    >
      {getTableMenuItems(editor).map((item, i) => {
        if (item.kind === 'divider') {
          return <div key={`d-${i}`} className="my-1 border-t border-border" />
        }
        return (
          <Fragment key={item.label}>
            <button
              type="button"
              onClick={() => {
                item.run()
                onClose()
              }}
              className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                item.danger ? 'text-red-600 hover:bg-red-50' : 'text-ink hover:bg-warm'
              }`}
            >
              <span className={item.danger ? 'text-red-600' : 'text-muted'}>{item.icon}</span>
              {item.label}
            </button>
          </Fragment>
        )
      })}
      {children}
    </div>,
    document.body,
  )
}
