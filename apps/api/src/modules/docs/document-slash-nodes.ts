import { Node, mergeAttributes } from '@tiptap/core'

const ToggleList = Node.create({
  name: 'toggleList',
  group: 'block',
  content: 'toggleSummary toggleContent',
  defining: true,
  parseHTML: () => [{ tag: 'details[data-toggle-list]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'details',
    mergeAttributes({ 'data-toggle-list': '', open: '' }, HTMLAttributes),
    0,
  ],
})

const ToggleSummary = Node.create({
  name: 'toggleSummary',
  content: 'inline*',
  defining: true,
  parseHTML: () => [{ tag: 'summary' }],
  renderHTML: ({ HTMLAttributes }) => ['summary', HTMLAttributes, 0],
})

const ToggleContent = Node.create({
  name: 'toggleContent',
  content: 'block+',
  defining: true,
  parseHTML: () => [{ tag: 'div[data-toggle-content]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'div',
    mergeAttributes({ 'data-toggle-content': '' }, HTMLAttributes),
    0,
  ],
})

const PullQuote = Node.create({
  name: 'pullQuote',
  group: 'block',
  content: 'block+',
  defining: true,
  parseHTML: () => [{ tag: 'blockquote[data-pull-quote]', priority: 60 }],
  renderHTML: ({ HTMLAttributes }) => [
    'blockquote',
    mergeAttributes({ 'data-pull-quote': '' }, HTMLAttributes),
    0,
  ],
})

const DocumentReference = Node.create({
  name: 'documentReference',
  inline: true,
  group: 'inline',
  atom: true,
  selectable: false,
  addAttributes() {
    return {
      kind: {
        default: 'person',
        parseHTML: (element) => element.getAttribute('data-reference-kind'),
        renderHTML: (attrs) => ({ 'data-reference-kind': attrs.kind }),
      },
      id: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-reference-id'),
        renderHTML: (attrs) => ({ 'data-reference-id': attrs.id }),
      },
      label: {
        default: '',
        parseHTML: (element) => element.textContent,
        renderHTML: () => ({}),
      },
    }
  },
  parseHTML: () => [{ tag: '[data-document-reference]', priority: 60 }],
  renderHTML({ node, HTMLAttributes }) {
    const prefix =
      node.attrs.kind === 'task' ? '/tasks/' : node.attrs.kind === 'page' ? '/docs/' : null
    const href = prefix ? prefix + encodeURIComponent(node.attrs.id) : null
    return [
      href ? 'a' : 'span',
      mergeAttributes(HTMLAttributes, { 'data-document-reference': '', ...(href ? { href } : {}) }),
      node.attrs.label,
    ]
  },
  renderText: ({ node }) => node.attrs.label,
})

export const DOCUMENT_SLASH_NODES = [
  ToggleList,
  ToggleSummary,
  ToggleContent,
  PullQuote,
  DocumentReference,
]
