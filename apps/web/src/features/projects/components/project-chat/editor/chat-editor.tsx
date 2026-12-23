import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import type { PickerItem } from '../composer-picker'
import {
  ReferenceMention,
  type ReferenceMentionAttrs,
  type MentionKind,
} from './reference-mention-extension'
import { MentionWatcher, type MentionMatch } from './use-suggestion'
import { serializeEditor, type SerializedComposer } from './serialize'
import { shouldExitHeadingOnEnter, shouldSubmitOnEnter } from './chat-editor-keyboard'

type FormatMark = 'bold' | 'italic' | 'strike' | 'code'
type FormatBlock =
  | 'heading2'
  | 'heading3'
  | 'bulletList'
  | 'orderedList'
  | 'blockquote'
  | 'codeBlock'
export type FormatAction = FormatMark | FormatBlock

export interface ChatEditorHandle {
  focus: () => void
  clear: () => void
  isEmpty: () => boolean
  getSerialized: () => SerializedComposer
  getJSON: () => JSONContent
  setJSON: (json: JSONContent) => void
  insertReference: (item: PickerItem, range?: { from: number; to: number }) => void
  insertAtCursor: (text: string) => void
  toggleFormat: (action: FormatAction) => void
  isFormatActive: (action: FormatAction) => boolean
  setLink: (href: string | null) => void
  getActiveLink: () => string
  subscribe: (listener: () => void) => () => void
}

interface ChatEditorProps {
  placeholder?: string
  disabled?: boolean
  onSubmit: () => void
  onPicker: (state: MentionMatch | null) => void
  onTyping?: () => void
  onPaste?: (event: ClipboardEvent) => boolean
  onArrowUpEmpty?: () => void
  onEscape?: () => void
}

function attrsForItem(item: PickerItem): ReferenceMentionAttrs {
  if (item.type === 'special') {
    const kind: MentionKind = item.id === '__everyone__' ? 'everyone' : 'here'
    return { refType: 'people', id: item.id, label: kind, kind }
  }
  if (item.type === 'people') {
    return {
      refType: 'people',
      id: item.user.id,
      label: [item.user.firstName, item.user.lastName].filter(Boolean).join(' '),
      kind: 'user',
    }
  }
  if (item.type === 'files') {
    return { refType: 'file', id: item.file.id, label: item.file.fileName }
  }
  if (item.type === 'blockers') {
    return { refType: 'blocker', id: item.blocker.id, label: item.blocker.title }
  }
  if (item.type === 'tasks') {
    return { refType: 'task', id: item.task.id, label: item.task.title }
  }
  return { refType: 'doc', id: item.doc.id, label: item.doc.title }
}

export const ChatEditor = forwardRef<ChatEditorHandle, ChatEditorProps>(function ChatEditor(
  { placeholder, disabled, onSubmit, onPicker, onTyping, onPaste, onArrowUpEmpty, onEscape },
  ref,
) {
  const onSubmitRef = useRef(onSubmit)
  const onPickerRef = useRef(onPicker)
  const onTypingRef = useRef(onTyping)
  const onPasteRef = useRef(onPaste)
  // Driven synchronously by the MentionWatcher below — avoids the React
  // state gap where `picker` would still be null on the next keydown.
  const isPickerOpenRef = useRef(false)
  const onArrowUpEmptyRef = useRef(onArrowUpEmpty)
  onArrowUpEmptyRef.current = onArrowUpEmpty
  const onEscapeRef = useRef(onEscape)
  onEscapeRef.current = onEscape

  onSubmitRef.current = onSubmit
  onPickerRef.current = onPicker
  onTypingRef.current = onTyping
  onPasteRef.current = onPaste

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        horizontalRule: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
        },
      }),
      Placeholder.configure({
        placeholder: placeholder || 'Message this channel...',
        emptyEditorClass: 'is-editor-empty',
      }),
      ReferenceMention,
      MentionWatcher.configure({
        onChange: (m) => {
          isPickerOpenRef.current = m !== null
          onPickerRef.current?.(m)
        },
      }),
    ],
    editable: !disabled,
    editorProps: {
      attributes: {
        class:
          'chat-editor-content w-full text-[14px] leading-relaxed bg-transparent px-3.5 pt-3 pb-1 focus:outline-none min-h-[24px] max-h-[240px] overflow-y-auto',
      },
      handleKeyDown: (_view, event) => {
        if (event.key === 'Escape' && onEscapeRef.current) {
          event.preventDefault()
          onEscapeRef.current()
          return true
        }
        if (
          event.key === 'ArrowUp' &&
          !event.shiftKey &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.altKey &&
          !isPickerOpenRef.current
        ) {
          // Only fire when editor is empty so users can still navigate within their text.
          const isEmpty = _view.state.doc.textContent.length === 0
          if (isEmpty) {
            event.preventDefault()
            onArrowUpEmptyRef.current?.()
            return true
          }
        }
        if (event.key === 'Enter') {
          if (isPickerOpenRef.current) return true
          const activeBlocks = ['listItem', 'blockquote', 'codeBlock', 'heading'].filter((type) =>
            editor?.isActive(type),
          )
          if (shouldExitHeadingOnEnter(event, activeBlocks)) {
            event.preventDefault()
            editor?.chain().splitBlock().setParagraph().run()
            return true
          }
          if (shouldSubmitOnEnter(event, activeBlocks)) {
            event.preventDefault()
            onSubmitRef.current?.()
            return true
          }
        }
        return false
      },
      handlePaste: (_view, event) => {
        if (onPasteRef.current?.(event as ClipboardEvent)) return true
        return false
      },
    },
    onUpdate: () => {
      onTypingRef.current?.()
    },
  })

  useEffect(() => {
    if (editor) editor.setEditable(!disabled)
  }, [disabled, editor])

  useImperativeHandle(
    ref,
    () => ({
      focus: () => editor?.commands.focus(),
      clear: () => editor?.commands.clearContent(true),
      isEmpty: () => !editor || editor.isEmpty,
      getSerialized: () => {
        if (!editor)
          return {
            content: '',
            mentions: { userIds: [], everyone: false, here: false },
            references: [],
          }
        return serializeEditor(editor.getJSON())
      },
      getJSON: () => (editor ? editor.getJSON() : ({ type: 'doc', content: [] } as JSONContent)),
      setJSON: (json) => {
        if (!editor) return
        try {
          editor.commands.setContent(json, { emitUpdate: false })
        } catch {
          // Malformed/legacy JSON — clear silently rather than throw.
          editor.commands.clearContent(true)
        }
      },
      insertReference: (item, range) => {
        if (!editor) return
        const attrs = attrsForItem(item)
        const node = { type: 'referenceMention', attrs }
        const chain = editor.chain().focus()
        if (range && range.from < range.to) {
          chain.deleteRange(range).insertContent([node, { type: 'text', text: ' ' }])
        } else {
          chain.insertContent([node, { type: 'text', text: ' ' }])
        }
        chain.run()
      },
      insertAtCursor: (text) => {
        if (!editor) return
        editor.chain().focus().insertContent(text).run()
      },
      toggleFormat: (action) => {
        if (!editor) return
        const chain = editor.chain().focus()
        switch (action) {
          case 'heading2':
            chain.toggleHeading({ level: 2 }).run()
            break
          case 'heading3':
            chain.toggleHeading({ level: 3 }).run()
            break
          case 'bold':
            chain.toggleBold().run()
            break
          case 'italic':
            chain.toggleItalic().run()
            break
          case 'strike':
            chain.toggleStrike().run()
            break
          case 'code':
            chain.toggleCode().run()
            break
          case 'bulletList':
            chain.toggleBulletList().run()
            break
          case 'orderedList':
            chain.toggleOrderedList().run()
            break
          case 'blockquote':
            chain.toggleBlockquote().run()
            break
          case 'codeBlock':
            chain.toggleCodeBlock().run()
            break
        }
      },
      isFormatActive: (action) => {
        if (!editor) return false
        if (action === 'heading2') return editor.isActive('heading', { level: 2 })
        if (action === 'heading3') return editor.isActive('heading', { level: 3 })
        return editor.isActive(action)
      },
      setLink: (href) => {
        if (!editor) return
        if (!href) {
          editor.chain().focus().extendMarkRange('link').unsetLink().run()
          return
        }
        editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
      },
      getActiveLink: () => {
        const href = editor?.getAttributes('link').href
        return typeof href === 'string' ? href : ''
      },
      subscribe: (listener) => {
        if (!editor) return () => {}
        editor.on('selectionUpdate', listener)
        editor.on('transaction', listener)
        return () => {
          editor.off('selectionUpdate', listener)
          editor.off('transaction', listener)
        }
      },
    }),
    [editor],
  )

  return <EditorContent editor={editor} />
})
