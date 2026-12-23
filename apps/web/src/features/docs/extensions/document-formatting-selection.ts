import type { Editor } from '@tiptap/react'
import { TextSelection } from '@tiptap/pm/state'

export function shouldShowDocumentFormatting(editor: Editor) {
  if (editor.isDestroyed) return false
  const { selection, doc } = editor.state
  return (
    !editor.isDestroyed &&
    editor.isEditable &&
    selection instanceof TextSelection &&
    !selection.empty &&
    !editor.isActive('codeBlock') &&
    doc.textBetween(selection.from, selection.to).length > 0 &&
    (editor.isFocused ||
      !!editor.view.dom.parentElement
        ?.querySelector('[data-document-formatting]')
        ?.contains(document.activeElement))
  )
}
