import { useEffect, useRef, type ReactNode } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import type { Editor } from '@tiptap/react'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { DocBlockOptions } from './doc-block-options'
import { DocMenu } from './doc-menu'

export function DocBlockContextMenu({
  editor,
  position,
  onClose,
  children,
}: {
  editor: Editor | null
  position: { x: number; y: number } | null
  onClose: () => void
  children?: ReactNode
}) {
  const createPortal = useModalPortal(() => {
    onClose()
  })
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position)
  useEffect(() => {
    if (!position) return
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    const close = () => onClose()
    const scroll = (event: Event) => {
      if (!(event.target instanceof Node) || !ref.current?.contains(event.target)) onClose()
    }
    document.addEventListener('pointerdown', outside)
    window.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', close)
    editor?.on('destroy', close)
    return () => {
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', close)
      editor?.off('destroy', close)
    }
  }, [editor, onClose, position])
  if (!editor?.isEditable || !position) return null
  return createPortal(
    <div
      ref={ref}
      className="fixed z-50"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
    >
      <DocMenu
        label="Block type"
        onClose={() => {
          onClose()
          editor.commands.focus()
        }}
      >
        <DocBlockOptions editor={editor} onSelect={onClose} />
        {children}
      </DocMenu>
    </div>,
    document.body,
  )
}
