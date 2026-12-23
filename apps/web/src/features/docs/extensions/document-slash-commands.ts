import type { ChainedCommands, Editor } from '@tiptap/core'
import { TextSelection } from '@tiptap/pm/state'
import { runDocumentSlashChain } from './document-slash-history'
import {
  Type,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  ListChecks,
  List,
  ListOrdered,
  ListCollapse,
  Bookmark,
  SquareCode,
  Quote,
  TextQuote,
  UserRound,
  File,
  CircleCheck,
  Table2,
  Minus,
  type LucideIcon,
} from 'lucide-react'

export interface DocumentCommand {
  id: string
  label: string
  keywords: string
  group: 'Text' | 'Inline' | 'Other'
  column: 0 | 1
  icon: LucideIcon
}

export const DOCUMENT_COMMANDS: DocumentCommand[] = [
  {
    id: 'paragraph',
    label: 'Normal text',
    keywords: 'paragraph plain',
    group: 'Text',
    column: 0,
    icon: Type,
  },
  {
    id: 'heading-1',
    label: 'Heading 1',
    keywords: 'h1 title',
    group: 'Text',
    column: 0,
    icon: Heading1,
  },
  {
    id: 'heading-2',
    label: 'Heading 2',
    keywords: 'h2 subtitle',
    group: 'Text',
    column: 0,
    icon: Heading2,
  },
  { id: 'heading-3', label: 'Heading 3', keywords: 'h3', group: 'Text', column: 0, icon: Heading3 },
  { id: 'heading-4', label: 'Heading 4', keywords: 'h4', group: 'Text', column: 0, icon: Heading4 },
  {
    id: 'checklist',
    label: 'Checklist',
    keywords: 'todo task list checkbox',
    group: 'Text',
    column: 0,
    icon: ListChecks,
  },
  {
    id: 'bullet-list',
    label: 'Bulleted list',
    keywords: 'bullet unordered ul',
    group: 'Text',
    column: 0,
    icon: List,
  },
  {
    id: 'numbered-list',
    label: 'Numbered list',
    keywords: 'ordered ol',
    group: 'Text',
    column: 1,
    icon: ListOrdered,
  },
  {
    id: 'toggle-list',
    label: 'Toggle list',
    keywords: 'collapsible details disclosure',
    group: 'Text',
    column: 1,
    icon: ListCollapse,
  },
  {
    id: 'banner',
    label: 'Banners',
    keywords: 'callout notice alert',
    group: 'Text',
    column: 1,
    icon: Bookmark,
  },
  {
    id: 'code-block',
    label: 'Code block',
    keywords: 'pre snippet',
    group: 'Text',
    column: 1,
    icon: SquareCode,
  },
  {
    id: 'blockquote',
    label: 'Block quote',
    keywords: 'blockquote citation',
    group: 'Text',
    column: 1,
    icon: Quote,
  },
  {
    id: 'pull-quote',
    label: 'Pull quote',
    keywords: 'quotation',
    group: 'Text',
    column: 1,
    icon: TextQuote,
  },
  {
    id: 'mention-person',
    label: 'Mention a Person',
    keywords: 'user people member',
    group: 'Inline',
    column: 0,
    icon: UserRound,
  },
  {
    id: 'mention-task',
    label: 'Mention a Task',
    keywords: 'reference task',
    group: 'Inline',
    column: 0,
    icon: CircleCheck,
  },
  {
    id: 'mention-page',
    label: 'Mention a Page',
    keywords: 'document doc link reference',
    group: 'Inline',
    column: 1,
    icon: File,
  },
  {
    id: 'table',
    label: 'Table',
    keywords: 'grid rows columns',
    group: 'Other',
    column: 0,
    icon: Table2,
  },
  {
    id: 'divider',
    label: 'Divider',
    keywords: 'horizontal rule separator hr',
    group: 'Other',
    column: 1,
    icon: Minus,
  },
]

export function filterDocumentCommands(query: string) {
  const words = query.trim().toLowerCase().split(/\s+/)
  return DOCUMENT_COMMANDS.filter((command) => {
    const searchable = `${command.label} ${command.keywords}`.toLowerCase()
    return words.every((word) => searchable.includes(word))
  })
}

function formatCommand(chain: ChainedCommands, id: string): ChainedCommands | null {
  if (id === 'paragraph') return chain.clearNodes().setParagraph()
  if (id.startsWith('heading-')) {
    const level = Number(id.at(-1)) as 1 | 2 | 3 | 4
    return chain.clearNodes().setHeading({ level })
  }
  if (id === 'checklist') return chain.clearNodes().toggleTaskList()
  if (id === 'bullet-list') return chain.clearNodes().toggleBulletList()
  if (id === 'numbered-list') return chain.clearNodes().toggleOrderedList()
  if (id === 'banner') return chain.clearNodes().setBanner()
  if (id === 'code-block') return chain.clearNodes().setCodeBlock()
  if (id === 'blockquote') return chain.clearNodes().wrapIn('blockquote')
  if (id === 'pull-quote') return chain.clearNodes().wrapIn('pullQuote')
  if (id === 'table') return chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true })
  if (id === 'divider') return chain.setHorizontalRule()
  if (id === 'toggle-list') {
    return chain.clearNodes().command(({ tr, state }) => {
      const { $from } = tr.selection
      const start = $from.before()
      const offset = $from.parentOffset
      const { nodes } = state.schema
      tr.replaceWith(
        start,
        $from.after(),
        nodes.toggleList.create(null, [
          nodes.toggleSummary.create(null, $from.parent.content),
          nodes.toggleContent.create(null, nodes.paragraph.create()),
        ]),
      )
      tr.setSelection(TextSelection.create(tr.doc, start + 2 + offset))
      return true
    })
  }
  return null
}

export function runDocumentCommand(
  editor: Editor,
  id: string,
  range: { from: number; to: number },
) {
  if (!editor.isEditable || !range || range.from >= range.to) return false
  if (!editor.state.doc.textBetween(range.from, range.to).startsWith('/')) return false
  const chain = formatCommand(editor.chain().deleteRange(range), id)
  if (!chain) return false
  return runDocumentSlashChain(editor, chain)
}

export function runDocumentBlockCommand(editor: Editor, id: string) {
  if (editor.isDestroyed) return false
  const selection = editor.state.selection
  if (
    !editor.isEditable ||
    !(selection instanceof TextSelection) ||
    !selection.$from.parent.isTextblock ||
    !DOCUMENT_COMMANDS.some((command) => command.id === id && command.group === 'Text')
  )
    return false
  const chain = formatCommand(editor.chain(), id)
  return chain ? runDocumentSlashChain(editor, chain) : false
}
