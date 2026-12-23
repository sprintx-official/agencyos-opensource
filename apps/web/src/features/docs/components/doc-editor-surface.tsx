import { useState, type ReactNode } from 'react'
import { EditorContent, type Editor } from '@tiptap/react'
import { DocFormattingMenu } from './doc-formatting-menu'
import { DocSlashMenu } from './doc-slash-menu'
import { DocBannerBubbleMenu } from './doc-banner-bubble-menu'
import { DocTableOverlay } from './doc-table-overlay'
import { DocTableContextMenu } from './doc-table-context-menu'
import { DocBlockContextMenu } from './doc-block-context-menu'
import { docMenuItemClass } from './doc-menu'
import './tiptap-styles.css'

export interface DocumentEditorAction {
  label: string
  icon?: ReactNode
  onSelect: () => void
}

interface DocEditorSurfaceProps {
  editor: Editor | null
  editable?: boolean
  contextMenuActions?: DocumentEditorAction[]
}

export function DocEditorSurface({
  editor,
  editable = true,
  contextMenuActions,
}: DocEditorSurfaceProps) {
  const [menu, setMenu] = useState<{
    x: number
    y: number
    kind: 'block' | 'table'
  } | null>(null)
  const close = () => setMenu(null)
  const actions = contextMenuActions?.map(({ label, icon, onSelect }) => (
    <button
      key={label}
      type="button"
      role="menuitem"
      className={docMenuItemClass}
      onClick={() => {
        close()
        onSelect()
      }}
    >
      {icon}
      {label}
    </button>
  ))

  return (
    <div
      className="tiptap-editor relative flex-1"
      onContextMenu={(event) => {
        if (!editable || !editor?.isEditable || editor.isDestroyed) return
        const cell = (event.target as HTMLElement).closest('td, th')
        const hit = editor.view.posAtCoords({ left: event.clientX, top: event.clientY })
        if (cell) {
          const position =
            hit && editor.state.doc.resolve(hit.pos).parent.isTextblock
              ? hit.pos
              : editor.view.posAtDOM(cell, 0) + 1
          editor.commands.setTextSelection(position)
          event.preventDefault()
          setMenu({ x: event.clientX, y: event.clientY, kind: 'table' })
          return
        }
        if (!hit || !editor.state.doc.resolve(hit.pos).parent.isTextblock) return
        const { from, to } = editor.state.selection
        if (hit.pos < from || hit.pos > to || from === to) {
          editor.commands.setTextSelection(hit.pos)
        }
        event.preventDefault()
        setMenu({
          x: event.clientX,
          y: event.clientY,
          kind: 'block',
        })
      }}
    >
      <EditorContent editor={editor} />
      {editable && editor?.isEditable && (
        <>
          <DocFormattingMenu editor={editor} />
          <DocSlashMenu editor={editor} />
          <DocBannerBubbleMenu editor={editor} />
          <DocTableOverlay editor={editor} />
          <DocTableContextMenu
            editor={editor}
            position={menu?.kind === 'table' ? menu : null}
            onClose={close}
          >
            {actions}
          </DocTableContextMenu>
          <DocBlockContextMenu
            editor={editor}
            position={menu?.kind === 'block' ? menu : null}
            onClose={close}
          >
            {actions}
          </DocBlockContextMenu>
        </>
      )}
    </div>
  )
}
