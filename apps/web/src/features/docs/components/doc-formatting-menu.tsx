import { useEffect } from 'react'
import { BubbleMenu } from '@tiptap/react/menus'
import type { Editor } from '@tiptap/react'
import { shouldShowDocumentFormatting } from '../extensions/document-formatting-selection'
import { DocEditorToolbar } from './doc-editor-toolbar'

export function DocFormattingMenu({ editor }: { editor: Editor | null }) {
  useEffect(() => {
    if (!editor) return
    const hideOutside = (event: FocusEvent) => {
      const target = event.target
      if (editor.isDestroyed || !(target instanceof HTMLElement)) return
      if (!editor.view.dom.contains(target) && !target.closest('[data-document-formatting]')) {
        editor.commands.setMeta('documentTextFormatting', 'hide')
      }
    }
    document.addEventListener('focusin', hideOutside)
    return () => document.removeEventListener('focusin', hideOutside)
  }, [editor])
  if (!editor || editor.isDestroyed || !editor.isEditable) return null
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="documentTextFormatting"
      updateDelay={0}
      shouldShow={({ editor: ed }) => shouldShowDocumentFormatting(ed)}
      options={{ placement: 'top', flip: true, shift: { padding: 8 } }}
      data-document-formatting="true"
      className="z-50 rounded-md border border-border bg-white p-0.5 shadow-sm"
    >
      <DocEditorToolbar editor={editor} />
    </BubbleMenu>
  )
}
