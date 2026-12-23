import type { ReactNode } from 'react'
import type { Editor } from '@tiptap/react'

type TableMenuAction = {
  kind: 'action'
  label: string
  icon: ReactNode
  run: () => void
  danger?: boolean
}

export type TableMenuItem = TableMenuAction | { kind: 'divider' }

const SVG_PROPS = {
  width: 14,
  height: 14,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

function Icon({ children }: { children: ReactNode }) {
  return <svg {...SVG_PROPS}>{children}</svg>
}

const ICONS = {
  rowAbove: (
    <Icon>
      <rect x="3" y="11" width="18" height="10" rx="1.5" />
      <line x1="3" y1="16" x2="21" y2="16" />
      <line x1="12" y1="3" x2="12" y2="8" />
      <polyline points="9 6 12 3 15 6" />
    </Icon>
  ),
  rowBelow: (
    <Icon>
      <rect x="3" y="3" width="18" height="10" rx="1.5" />
      <line x1="3" y1="8" x2="21" y2="8" />
      <line x1="12" y1="16" x2="12" y2="21" />
      <polyline points="9 18 12 21 15 18" />
    </Icon>
  ),
  columnLeft: (
    <Icon>
      <rect x="11" y="3" width="10" height="18" rx="1.5" />
      <line x1="16" y1="3" x2="16" y2="21" />
      <line x1="3" y1="12" x2="8" y2="12" />
      <polyline points="6 9 3 12 6 15" />
    </Icon>
  ),
  columnRight: (
    <Icon>
      <rect x="3" y="3" width="10" height="18" rx="1.5" />
      <line x1="8" y1="3" x2="8" y2="21" />
      <line x1="16" y1="12" x2="21" y2="12" />
      <polyline points="18 9 21 12 18 15" />
    </Icon>
  ),
  deleteRow: (
    <Icon>
      <rect x="3" y="3" width="18" height="18" rx="1.5" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="9" y1="17" x2="15" y2="17" />
    </Icon>
  ),
  deleteColumn: (
    <Icon>
      <rect x="3" y="3" width="18" height="18" rx="1.5" />
      <line x1="12" y1="3" x2="12" y2="21" />
      <line x1="17" y1="9" x2="17" y2="15" />
    </Icon>
  ),
  deleteTable: (
    <Icon>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </Icon>
  ),
}

export function getRowActions(editor: Editor): TableMenuItem[] {
  const chain = () => editor.chain().focus()
  return [
    {
      kind: 'action',
      label: 'Add row above',
      icon: ICONS.rowAbove,
      run: () => chain().addRowBefore().run(),
    },
    {
      kind: 'action',
      label: 'Add row below',
      icon: ICONS.rowBelow,
      run: () => chain().addRowAfter().run(),
    },
    { kind: 'divider' },
    {
      kind: 'action',
      label: 'Delete row',
      icon: ICONS.deleteRow,
      run: () => chain().deleteRow().run(),
      danger: true,
    },
  ]
}

export function getColumnActions(editor: Editor): TableMenuItem[] {
  const chain = () => editor.chain().focus()
  return [
    {
      kind: 'action',
      label: 'Add column left',
      icon: ICONS.columnLeft,
      run: () => chain().addColumnBefore().run(),
    },
    {
      kind: 'action',
      label: 'Add column right',
      icon: ICONS.columnRight,
      run: () => chain().addColumnAfter().run(),
    },
    { kind: 'divider' },
    {
      kind: 'action',
      label: 'Delete column',
      icon: ICONS.deleteColumn,
      run: () => chain().deleteColumn().run(),
      danger: true,
    },
  ]
}

export function getTableMenuItems(editor: Editor): TableMenuItem[] {
  const chain = () => editor.chain().focus()
  return [
    {
      kind: 'action',
      label: 'Add row above',
      icon: ICONS.rowAbove,
      run: () => chain().addRowBefore().run(),
    },
    {
      kind: 'action',
      label: 'Add row below',
      icon: ICONS.rowBelow,
      run: () => chain().addRowAfter().run(),
    },
    {
      kind: 'action',
      label: 'Add column left',
      icon: ICONS.columnLeft,
      run: () => chain().addColumnBefore().run(),
    },
    {
      kind: 'action',
      label: 'Add column right',
      icon: ICONS.columnRight,
      run: () => chain().addColumnAfter().run(),
    },
    { kind: 'divider' },
    {
      kind: 'action',
      label: 'Delete row',
      icon: ICONS.deleteRow,
      run: () => chain().deleteRow().run(),
      danger: true,
    },
    {
      kind: 'action',
      label: 'Delete column',
      icon: ICONS.deleteColumn,
      run: () => chain().deleteColumn().run(),
      danger: true,
    },
    {
      kind: 'action',
      label: 'Delete table',
      icon: ICONS.deleteTable,
      run: () => chain().deleteTable().run(),
      danger: true,
    },
  ]
}
