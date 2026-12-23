import type { AnyExtension } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import Link from '@tiptap/extension-link'
import Highlight from '@tiptap/extension-highlight'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import { TextStyle } from '@tiptap/extension-text-style'
import { Color } from '@tiptap/extension-color'
import { Banner } from './banner-extension'
import { DocImage } from './doc-image'
import { DocumentBlocks } from './document-blocks'
import { DocumentSlash } from './document-slash-extension'
import { DocumentTable } from './document-table'

interface DocumentExtensionsOptions {
  placeholder?: string
  collaborative?: boolean
  image?: AnyExtension
}

export function createDocumentExtensions({
  placeholder = 'Start writing, or type / for commands...',
  collaborative = false,
  image = DocImage.configure({
    inline: false,
    allowBase64: false,
    HTMLAttributes: { class: 'rounded-md max-w-full my-2' },
  }),
}: DocumentExtensionsOptions = {}) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      link: false,
      ...(collaborative ? { undoRedo: false } : {}),
    }),
    Placeholder.configure({ placeholder }),
    Link.configure({
      openOnClick: false,
      HTMLAttributes: { class: 'text-blue-600 underline cursor-pointer' },
    }),
    Highlight.configure({ HTMLAttributes: { class: 'bg-yellow-100 rounded px-0.5' } }),
    image,
    TaskList,
    TaskItem.configure({ nested: true }),
    DocumentTable.configure({ resizable: true, handleWidth: 6, cellMinWidth: 40 }),
    TableRow,
    TableCell,
    TableHeader,
    TextStyle,
    Color,
    Banner,
    ...DocumentBlocks,
    DocumentSlash,
  ]
}
