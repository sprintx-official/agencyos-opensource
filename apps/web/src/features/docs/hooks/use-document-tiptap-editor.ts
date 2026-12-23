import { useEffect, useRef } from 'react'
import { useEditor } from '@tiptap/react'
import type { EditorView } from '@tiptap/pm/view'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCaret from '@tiptap/extension-collaboration-caret'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import type * as Y from 'yjs'

import {
  renderCollaborationCaret,
  renderCollaborationSelection,
} from '@/shared/components/rich-editor-collaboration'
import '@/shared/components/rich-editor-collaboration.css'

import { createDocumentExtensions } from '../extensions/document-editor-extensions'

interface DocumentEditorCollaboration {
  document: Y.Doc
  provider: HocuspocusProvider
  user: {
    id: string
    name: string
    avatarUrl: string | null
    color: string
  }
}

interface UseDocumentTiptapEditorInput {
  content: string
  editable: boolean
  collaborationEnabled: boolean
  collaboration: DocumentEditorCollaboration | null
  onBodyChange(content: string): void
  onBodyActiveChange(active: boolean): void
  uploadImages(view: EditorView, files: File[]): Promise<void>
}

export function useDocumentTiptapEditor({
  content,
  editable,
  collaborationEnabled,
  collaboration,
  onBodyChange,
  onBodyActiveChange,
  uploadImages,
}: UseDocumentTiptapEditorInput) {
  const editableRef = useRef(editable)
  const uploadImagesRef = useRef(uploadImages)
  editableRef.current = editable
  uploadImagesRef.current = uploadImages

  const editor = useEditor(
    {
      extensions: [
        ...createDocumentExtensions({ collaborative: Boolean(collaboration) }),
        ...(collaboration
          ? [
              Collaboration.configure({
                document: collaboration.document,
                field: 'body',
              }),
              CollaborationCaret.configure({
                provider: collaboration.provider,
                user: collaboration.user,
                render: renderCollaborationCaret,
                selectionRender: renderCollaborationSelection,
              }),
            ]
          : []),
      ],
      content: collaboration ? undefined : content,
      editable: false,
      editorProps: {
        attributes: {
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': 'Document body',
          class: [
            'outline-none min-h-[300px] prose prose-sm max-w-none focus:outline-none',
            collaborationEnabled ? 'collaboration-carets__editor' : '',
          ]
            .filter(Boolean)
            .join(' '),
        },
        handlePaste: (view, event) => {
          if (!editableRef.current || !view.editable) return false
          const items = event.clipboardData?.items
          if (!items) return false
          const files = Array.from(items).flatMap((item) => {
            if (!item.type.startsWith('image/')) return []
            const file = item.getAsFile()
            return file ? [file] : []
          })
          if (files.length === 0) return false
          event.preventDefault()
          void uploadImagesRef.current(view, files)
          return true
        },
        handleDrop: (view, event, _slice, moved) => {
          if (moved || !editableRef.current || !view.editable) return false
          const files = Array.from(event.dataTransfer?.files ?? []).filter((file) =>
            file.type.startsWith('image/'),
          )
          if (files.length === 0) return false
          event.preventDefault()
          void uploadImagesRef.current(view, files)
          return true
        },
      },
      onUpdate: ({ editor: updatedEditor }) => {
        if (!editableRef.current || collaborationEnabled) return
        onBodyChange(updatedEditor.getHTML())
      },
      onFocus: () => onBodyActiveChange(true),
      onBlur: () => onBodyActiveChange(false),
    },
    [collaboration?.document, collaboration?.provider],
  )

  useEffect(() => {
    editor?.setEditable(editable, false)
  }, [editable, editor])

  useEffect(() => () => onBodyActiveChange(false), [onBodyActiveChange])

  return editor
}
