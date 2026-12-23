import { Mark, Node, type AnyExtension, type Extensions, mergeAttributes } from '@tiptap/core'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import TaskItem from '@tiptap/extension-task-item'
import TaskList from '@tiptap/extension-task-list'
import StarterKit from '@tiptap/starter-kit'
import { DOCUMENT_SLASH_NODES } from './document-slash-nodes'

const DocumentImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      attachmentId: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-attachment-id'),
        renderHTML: (attributes) =>
          attributes.attachmentId ? { 'data-attachment-id': attributes.attachmentId } : {},
      },
      width: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-width') ?? element.getAttribute('width'),
        renderHTML: (attributes) => (attributes.width ? { 'data-width': attributes.width } : {}),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'img[src]:not([src^="data:"])' }, { tag: 'img[data-attachment-id]' }]
  },
})

const TextStyle = Mark.create({
  name: 'textStyle',
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (element) => colorFromStyle(element.getAttribute('style')),
        renderHTML: (attributes) =>
          attributes.color ? { style: `color: ${attributes.color}` } : {},
      },
    }
  },
  parseHTML() {
    return [{ tag: 'span[style]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0]
  },
})

const Banner = Node.create({
  name: 'banner',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      color: {
        default: 'gray',
        parseHTML: (element) => element.getAttribute('data-color') ?? 'gray',
        renderHTML: (attributes) => ({ 'data-color': attributes.color }),
      },
    }
  },
  parseHTML() {
    return [{ tag: 'div[data-banner]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes({ 'data-banner': '' }, HTMLAttributes), 0]
  },
})

const Table = Node.create({
  name: 'table',
  group: 'block',
  content: 'tableRow+',
  isolating: true,
  parseHTML: () => [{ tag: 'table' }],
  renderHTML: ({ HTMLAttributes }) => ['table', HTMLAttributes, ['tbody', 0]],
})

const TableRow = Node.create({
  name: 'tableRow',
  content: '(tableCell|tableHeader)*',
  parseHTML: () => [{ tag: 'tr' }],
  renderHTML: ({ HTMLAttributes }) => ['tr', HTMLAttributes, 0],
})

function createTableCell(name: 'tableCell' | 'tableHeader', tag: 'td' | 'th') {
  return Node.create({
    name,
    content: 'block+',
    isolating: true,
    addAttributes() {
      return {
        colspan: {
          default: 1,
          parseHTML: (element) => Number.parseInt(element.getAttribute('colspan') ?? '1', 10),
          renderHTML: (attributes) =>
            attributes.colspan === 1 ? {} : { colspan: attributes.colspan },
        },
        colwidth: {
          default: null,
          parseHTML: (element) => {
            const value = element.getAttribute('colwidth')
            return value
              ? value.split(',').map((width: string) => Number.parseInt(width, 10))
              : null
          },
          renderHTML: (attributes) =>
            attributes.colwidth ? { colwidth: attributes.colwidth.join(',') } : {},
        },
        rowspan: {
          default: 1,
          parseHTML: (element) => Number.parseInt(element.getAttribute('rowspan') ?? '1', 10),
          renderHTML: (attributes) =>
            attributes.rowspan === 1 ? {} : { rowspan: attributes.rowspan },
        },
      }
    },
    parseHTML: () => [{ tag }],
    renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
  })
}

export function createDocumentEditorExtensions(
  image: AnyExtension = DocumentImage.configure({ inline: false, allowBase64: false }),
): Extensions {
  return [
    StarterKit.configure({ link: false }),
    Link.configure({ openOnClick: false }),
    Highlight,
    TaskList,
    TaskItem.configure({ nested: true }),
    image,
    TextStyle,
    Banner,
    ...DOCUMENT_SLASH_NODES,
    Table,
    TableRow,
    createTableCell('tableCell', 'td'),
    createTableCell('tableHeader', 'th'),
  ]
}

function colorFromStyle(style: string | null): string | null {
  const match = /(?:^|;)\s*color\s*:\s*([^;]+)/i.exec(style ?? '')
  return match?.[1]?.trim() ?? null
}
