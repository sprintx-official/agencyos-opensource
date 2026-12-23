import { Extension, type Editor } from '@tiptap/core'
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { filterDocumentCommands } from './document-slash-commands'
import type { DocumentReferenceKind } from './document-blocks'

export interface DocumentSlashState {
  from: number
  to: number
  query: string
  reference?: DocumentReferenceKind
}

interface DocumentSlashStorage {
  snapshot: DocumentSlashState | null
  listeners: Set<() => void>
  onKeyDown: ((event: KeyboardEvent) => boolean) | null
}

declare module '@tiptap/core' {
  interface Storage {
    documentSlash: DocumentSlashStorage
  }
}

export const documentSlashKey = new PluginKey<DocumentSlashState | null>('document-slash')

export function dismissDocumentSlash(editor: Editor) {
  if (!editor.isDestroyed && documentSlashKey.getState(editor.state)) {
    editor.view.dispatch(editor.state.tr.setMeta(documentSlashKey, { dismiss: true }))
  }
}

function canOpen(editor: Editor, state: EditorState) {
  const marks = state.storedMarks ?? state.selection.$from.marks()
  return (
    editor.isEditable &&
    state.selection.empty &&
    state.selection.$from.parent.isTextblock &&
    !state.selection.$from.parent.type.spec.code &&
    !marks.some((mark) => mark.type.name === 'code' || mark.type.name === 'link')
  )
}

export const DocumentSlash = Extension.create<Record<string, never>, DocumentSlashStorage>({
  name: 'documentSlash',
  priority: 1100,
  addStorage() {
    return { snapshot: null, listeners: new Set(), onKeyDown: null }
  },
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        if (documentSlashKey.getState(this.editor.state)) return false
        const { selection } = this.editor.state
        if (
          !selection.empty ||
          !this.editor.isActive('heading') ||
          selection.$from.parentOffset !== selection.$from.parent.content.size
        )
          return false
        return this.editor.commands.splitBlock()
      },
    }
  },
  addProseMirrorPlugins() {
    const { editor, storage } = this
    return [
      new Plugin<DocumentSlashState | null>({
        key: documentSlashKey,
        state: {
          init: () => null,
          apply(tr, previous, _oldState, state) {
            const meta = tr.getMeta(documentSlashKey)
            if (meta?.dismiss || !canOpen(editor, state)) return null
            const from = meta?.open ?? (previous ? tr.mapping.map(previous.from, -1) : null)
            if (from === null) return null
            const to = state.selection.from
            if (to <= from || from < state.selection.$from.start()) return null
            const text = state.doc.textBetween(from, to, '\n', '\ufffc')
            if (!text.startsWith('/') || /[\n\ufffc/]/.test(text.slice(1))) return null
            const query = text.slice(1)
            const reference = meta?.open !== undefined ? meta.reference : previous?.reference
            if (!reference && filterDocumentCommands(query).length === 0) return null
            const next = { from, to, query, ...(reference ? { reference } : {}) }
            return previous &&
              previous.from === from &&
              previous.to === to &&
              previous.query === query &&
              previous.reference === reference
              ? previous
              : next
          },
        },
        props: {
          handleTextInput(view, from, to, text) {
            if (text !== '/' || from !== to || view.composing || !canOpen(editor, view.state))
              return false
            const { $from } = view.state.selection
            const before = $from.parent.textBetween(0, $from.parentOffset, undefined, '\ufffc')
            if (before && !/\s$/.test(before)) return false
            view.dispatch(
              view.state.tr.insertText(text, from, to).setMeta(documentSlashKey, { open: from }),
            )
            return true
          },
          handleKeyDown(_view, event) {
            if (
              !documentSlashKey.getState(editor.state) ||
              event.isComposing ||
              editor.view.composing
            )
              return false
            if (event.key === 'Escape') {
              dismissDocumentSlash(editor)
              return true
            }
            return storage.onKeyDown?.(event) ?? false
          },
          handleDOMEvents: {
            blur: () => {
              dismissDocumentSlash(editor)
              return false
            },
            compositionstart: () => {
              dismissDocumentSlash(editor)
              return false
            },
          },
          decorations(state) {
            const match = documentSlashKey.getState(state)
            if (!match || !editor.isEditable) return null
            return DecorationSet.create(state.doc, [
              Decoration.inline(match.from, match.to, {
                class: `doc-slash-query${match.query ? '' : ' is-empty'}`,
                'data-placeholder': match.reference
                  ? `Search ${match.reference === 'person' ? 'people' : `${match.reference}s`}`
                  : 'Search',
              }),
            ])
          },
        },
        view: () => ({
          update(view) {
            const next = editor.isEditable ? (documentSlashKey.getState(view.state) ?? null) : null
            if (storage.snapshot === next) return
            storage.snapshot = next
            storage.listeners.forEach((listener) => listener())
          },
          destroy() {
            storage.snapshot = null
            storage.listeners.forEach((listener) => listener())
            storage.listeners.clear()
          },
        }),
      }),
    ]
  },
})
