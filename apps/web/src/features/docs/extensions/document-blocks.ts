import { Node, mergeAttributes } from '@tiptap/core'
import { TextSelection } from '@tiptap/pm/state'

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
  addNodeView() {
    return () => {
      const dom = document.createElement('details')
      dom.setAttribute('data-toggle-list', '')
      dom.open = true
      return {
        dom,
        contentDOM: dom,
        ignoreMutation: (mutation) => mutation.type === 'attributes' && mutation.target === dom,
      }
    }
  },
})

const ToggleSummary = Node.create({
  name: 'toggleSummary',
  content: 'inline*',
  defining: true,
  parseHTML: () => [{ tag: 'summary' }],
  renderHTML: ({ HTMLAttributes }) => ['summary', HTMLAttributes, 0],
  addNodeView() {
    return () => {
      const dom = document.createElement('summary')
      const control = document.createElement('button')
      const contentDOM = document.createElement('span')
      control.type = 'button'
      control.contentEditable = 'false'
      control.setAttribute('data-toggle-control', '')
      control.setAttribute('aria-label', 'Collapse toggle list')
      control.setAttribute('aria-expanded', 'true')
      control.textContent = '▾'
      control.addEventListener('mousedown', (event) => event.preventDefault())
      control.addEventListener('click', (event) => {
        event.preventDefault()
        const details = dom.parentElement
        if (!(details instanceof HTMLDetailsElement)) return
        details.open = !details.open
        control.textContent = details.open ? '▾' : '▸'
        control.setAttribute(
          'aria-label',
          details.open ? 'Collapse toggle list' : 'Expand toggle list',
        )
        control.setAttribute('aria-expanded', String(details.open))
      })
      dom.append(control, contentDOM)
      return {
        dom,
        contentDOM,
        stopEvent: (event) => control.contains(event.target as globalThis.Node),
        ignoreMutation: (mutation) => control.contains(mutation.target),
      }
    }
  },
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { selection, doc } = this.editor.state
        if (selection.$from.parent.type.name !== this.name || !selection.empty) return false
        const bodyStart = selection.$from.after() + 2
        if (bodyStart >= doc.content.size) return false
        return this.editor.commands.setTextSelection(bodyStart)
      },
    }
  },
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
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { selection, tr } = this.editor.state
        const { $from } = selection
        if (!selection.empty || $from.parent.content.size > 0) return false
        for (let depth = $from.depth - 1; depth > 0; depth--) {
          if ($from.node(depth).type.name !== 'toggleContent') continue
          const content = $from.node(depth)
          if (content.childCount !== 1 || $from.parent.type.name !== 'paragraph') return false
          const after = $from.after(depth - 1)
          tr.insert(after, this.editor.schema.nodes.paragraph.create())
          this.editor.view.dispatch(tr.setSelection(TextSelection.create(tr.doc, after + 1)))
          return true
        }
        return false
      },
    }
  },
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

export type DocumentReferenceKind = 'person' | 'task' | 'page'

function documentReferenceHref(kind: string, id: string) {
  if (kind === 'task') return `/tasks/${encodeURIComponent(id)}`
  if (kind === 'page') return `/docs/${encodeURIComponent(id)}`
  return null
}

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
    const href = documentReferenceHref(node.attrs.kind, node.attrs.id)
    return [
      href ? 'a' : 'span',
      mergeAttributes(HTMLAttributes, { 'data-document-reference': '', ...(href ? { href } : {}) }),
      node.attrs.label,
    ]
  },
  renderText: ({ node }) => node.attrs.label,
})

export const DocumentBlocks = [
  ToggleList,
  ToggleSummary,
  ToggleContent,
  PullQuote,
  DocumentReference,
]
