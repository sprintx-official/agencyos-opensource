import { useCanManage } from '@/shared/lib/access'
import { useEffect, useRef, type ReactNode } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import type { Editor, Extensions } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import Link from '@tiptap/extension-link'
import Highlight from '@tiptap/extension-highlight'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCaret from '@tiptap/extension-collaboration-caret'
import type { HocuspocusProvider } from '@hocuspocus/provider'
import type * as Y from 'yjs'
import { ResizableImage } from './rich-editor-image'
import { Skeleton } from './ui/skeleton'
import { renderCollaborationCaret, renderCollaborationSelection } from './rich-editor-collaboration'
import './rich-editor-collaboration.css'

export interface RichEditorCollaboration {
  document: Y.Doc
  field: string
  provider: HocuspocusProvider
  user: {
    id: string
    name: string
    avatarUrl: string | null
    color: string
  }
}

export interface RichEditorProps {
  content: string
  onChange: (html: string) => void
  placeholder?: string
  editable?: boolean
  extensions?: Extensions
  renderEditor?: (editor: Editor) => ReactNode
  minHeight?: string
  collaboration?: RichEditorCollaboration
  /** Shows a text skeleton while the content is still loading (e.g. collaborative fields syncing). */
  loading?: boolean
}

function RichEditorLoading({ minHeight }: { minHeight: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading content"
      className="prose-editor"
      style={{ minHeight }}
    >
      <div className="space-y-3 px-3 py-3.5">
        <Skeleton className="h-3.5 w-11/12" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-4/5" />
      </div>
    </div>
  )
}

export function RichEditor({
  content,
  onChange,
  placeholder = 'Start writing...',
  editable: allowed = true,
  minHeight = '200px',
  collaboration,
  loading = false,
  extensions,
  renderEditor,
}: RichEditorProps) {
  const canManage = useCanManage('')
  const editable = allowed && canManage
  const isInternalUpdate = useRef(false)
  const editorRef = useRef<ReturnType<typeof useEditor>>(null)

  const editor = useEditor(
    {
      extensions: [
        ...(extensions ?? [
          StarterKit.configure({
            heading: { levels: [1, 2, 3] },
            link: false,
            ...(collaboration ? { undoRedo: false } : {}),
          }),
          Placeholder.configure({ placeholder }),
          Link.configure({ openOnClick: false }),
          Highlight,
          TaskList,
          TaskItem.configure({ nested: true }),
          ResizableImage.configure({ inline: true, allowBase64: true }),
        ]),
        ...(collaboration
          ? [
              Collaboration.configure({
                document: collaboration.document,
                field: collaboration.field,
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
      editable,
      content: collaboration ? undefined : content,
      editorProps: {
        attributes: {
          class: 'outline-none',
          style: `min-height: ${minHeight}`,
        },
        handlePaste(_, event) {
          if (!editorRef.current?.isEditable) return false
          const items = event.clipboardData?.items
          if (!items) return false
          for (const item of Array.from(items)) {
            if (item.type.startsWith('image/')) {
              event.preventDefault()
              const file = item.getAsFile()
              if (!file) continue
              const reader = new FileReader()
              reader.onload = (e) => {
                const src = e.target?.result as string
                if (src) editorRef.current?.chain().focus().setImage({ src }).run()
              }
              reader.readAsDataURL(file)
              return true
            }
          }
          return false
        },
      },
      onUpdate: ({ editor: ed }) => {
        if (collaboration) return
        isInternalUpdate.current = true
        onChange(ed.getHTML())
      },
    },
    [collaboration?.document, collaboration?.field, collaboration?.provider],
  )

  useEffect(() => {
    editorRef.current = editor
  }, [editor])

  useEffect(() => {
    if (!editor || editor.isDestroyed || collaboration) return
    if (isInternalUpdate.current) {
      isInternalUpdate.current = false
      return
    }
    if (editor.getHTML() !== content && !editor.isFocused) {
      editor.commands.setContent(content, { emitUpdate: false })
    }
  }, [collaboration, content, editor])

  useEffect(() => {
    if (
      editor &&
      !editor.isDestroyed &&
      collaboration &&
      typeof editor.commands.updateUser === 'function'
    ) {
      editor.commands.updateUser(collaboration.user)
    }
  }, [collaboration, editor])

  useEffect(() => {
    if (editor && !editor.isDestroyed) editor.setEditable(editable, false)
  }, [editable, editor])

  if (loading) return <RichEditorLoading minHeight={minHeight} />
  if (!editor) return null

  return (
    <div className="prose-editor overflow-hidden transition-all">
      {renderEditor ? renderEditor(editor) : <EditorContent editor={editor} />}
    </div>
  )
}
