import { useState, Fragment } from 'react'
import type { TrashData, TrashItem } from '../api/trash.api'
import { TrashContextMenu } from './trash-context-menu'
import { TrashChildrenRow } from './trash-children-row'

const TYPE_LABELS: Record<string, string> = {
  account: 'Account',
  project: 'Project',
  deliverable: 'Deliverable',
  task: 'Task',
  doc: 'Doc',
  meeting: 'Meeting',
  conversation: 'Conversation',
}

const EXPANDABLE_TYPES = new Set(['account', 'project', 'conversation'])

interface TrashTableProps {
  data: TrashData | undefined
  activeFilter: string | null
  onRestore: (entityType: string, id: string) => void
  onDelete: (entityType: string, id: string, name: string, x: number, y: number) => void
}

export function TrashTable({ data, activeFilter, onRestore, onDelete }: TrashTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<{
    x: number
    y: number
    entityType: string
    item: TrashItem
  } | null>(null)

  if (!data) return null

  const rows: { type: string; item: TrashItem }[] = []
  for (const [type, items] of Object.entries(data)) {
    if (activeFilter && activeFilter !== type) continue
    for (const item of items) {
      rows.push({ type, item })
    }
  }

  rows.sort((a, b) => new Date(b.item.deletedAt).getTime() - new Date(a.item.deletedAt).getTime())

  if (rows.length === 0) {
    return <div className="text-center py-12 text-sm text-muted">Trash is empty</div>
  }

  return (
    <>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left">
            <th className="px-4 py-2 text-xs font-medium text-muted w-8"></th>
            <th className="px-4 py-2 text-xs font-medium text-muted">Name</th>
            <th className="px-4 py-2 text-xs font-medium text-muted">Type</th>
            <th className="px-4 py-2 text-xs font-medium text-muted">Deleted</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ type, item }) => {
            const isExpandable =
              EXPANDABLE_TYPES.has(type) &&
              item.childCounts &&
              Object.values(item.childCounts).some((c) => c > 0)
            const isExpanded = expandedId === item.id

            return (
              <Fragment key={item.id}>
                <tr
                  className="border-b border-border/50 hover:bg-warm/50 cursor-context-menu"
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setContextMenu({ x: e.clientX, y: e.clientY, entityType: type, item })
                  }}
                  onClick={() => {
                    if (isExpandable) setExpandedId(isExpanded ? null : item.id)
                  }}
                >
                  <td className="px-4 py-2.5 text-xs text-muted">
                    {isExpandable && (
                      <span
                        className={`inline-block transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                      >
                        ▸
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-ink font-medium">{item.name}</td>
                  <td className="px-4 py-2.5">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-warm text-muted uppercase">
                      {TYPE_LABELS[type] || type}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-muted">
                    {new Date(item.deletedAt).toLocaleDateString()}
                  </td>
                </tr>
                {isExpanded && <TrashChildrenRow entityType={type} id={item.id} />}
              </Fragment>
            )
          })}
        </tbody>
      </table>

      {contextMenu && (
        <TrashContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          itemName={contextMenu.item.name}
          onClose={() => setContextMenu(null)}
          onRestore={() => onRestore(contextMenu.entityType, contextMenu.item.id)}
          onPermanentDelete={() =>
            onDelete(
              contextMenu.entityType,
              contextMenu.item.id,
              contextMenu.item.name,
              contextMenu.x,
              contextMenu.y,
            )
          }
        />
      )}
    </>
  )
}
