import Mention from '@tiptap/extension-mention'

export type RefType = 'people' | 'file' | 'doc' | 'blocker' | 'task'
export type MentionKind = 'user' | 'everyone' | 'here'

export interface ReferenceMentionAttrs {
  refType: RefType
  id: string
  label: string
  kind?: MentionKind
}

// People chips use a slightly tighter style than file/doc chips, mirroring
// the read-side rendering in MessageMarkdown. Keep these in sync.
const PEOPLE_CLASS = 'bg-blue-100 text-blue-700 rounded px-0.5 font-medium'
const REF_CLASS = 'bg-blue-50 text-blue-700 rounded px-1 font-medium'
const BLOCKER_CLASS = 'bg-red-100 text-red-700 rounded px-1 font-medium'
const TASK_CLASS = 'bg-emerald-100 text-emerald-700 rounded px-1 font-medium'

function placeholderFor(refType: RefType, label: string): string {
  if (refType === 'people') return `@${label} `
  if (refType === 'file') return `[file: ${label}] `
  if (refType === 'blocker') return `[blocker: ${label}] `
  if (refType === 'task') return `[task: ${label}] `
  return `[doc: ${label}] `
}

function displayFor(_refType: RefType, label: string): string {
  return label
}

export const ReferenceMention = Mention.extend({
  name: 'referenceMention',

  // atom: chip behaves as a single character (backspace deletes the whole chip).
  atom: true,
  selectable: false,
  inline: true,
  group: 'inline',

  addAttributes() {
    return {
      refType: {
        default: 'people',
        parseHTML: (el) => el.getAttribute('data-ref-type') ?? 'people',
        renderHTML: (attrs) => ({ 'data-ref-type': attrs.refType }),
      },
      id: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-id'),
        renderHTML: (attrs) => ({ 'data-id': attrs.id }),
      },
      label: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-label') ?? '',
        renderHTML: (attrs) => ({ 'data-label': attrs.label }),
      },
      kind: {
        default: 'user' as MentionKind,
        parseHTML: (el) => (el.getAttribute('data-kind') as MentionKind) ?? 'user',
        renderHTML: (attrs) => ({ 'data-kind': attrs.kind }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-mention]' }]
  },

  renderHTML({ node }) {
    const refType = (node.attrs.refType as RefType) ?? 'people'
    const label = (node.attrs.label as string) ?? ''
    const className =
      refType === 'people'
        ? PEOPLE_CLASS
        : refType === 'blocker'
          ? BLOCKER_CLASS
          : refType === 'task'
            ? TASK_CLASS
            : REF_CLASS
    return [
      'span',
      {
        'data-mention': '',
        'data-ref-type': refType,
        'data-id': node.attrs.id ?? '',
        'data-label': label,
        class: className,
      },
      displayFor(refType, label),
    ]
  },

  renderText({ node }) {
    const refType = (node.attrs.refType as RefType) ?? 'people'
    const label = (node.attrs.label as string) ?? ''
    return placeholderFor(refType, label)
  },
})

export { placeholderFor as referencePlaceholder }
