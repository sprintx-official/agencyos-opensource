import React from 'react'
import type { DocInfo } from '@agencyos/types'
import { useDocChildren } from '../hooks/use-doc-tree'
import { useDocContextMenu } from '../hooks/use-doc-context-menu'
import { DocContextMenu } from './doc-context-menu'
import { Svg } from './docs-tree-icon'

const MAX_DEPTH = 3

interface TreeSidebarNodeProps {
  doc: DocInfo
  level: number
  selectedDocId: string | null
  expandedIds: Set<string>
  currentUserId?: string
  onToggleExpand: (id: string) => void
  onSelectDoc: (id: string) => void
  onAddSubPageUnder: (parentId: string) => void
  onContextMenu: (e: React.MouseEvent, doc: DocInfo) => void
  onPinDoc: (id: string, isPinned: boolean) => void
  onShareDoc?: (id: string) => void
  onHistoryDoc?: (id: string) => void
  onDeleteDoc: (id: string) => void
}

export function TreeSidebarNode({
  doc,
  level,
  selectedDocId,
  expandedIds,
  currentUserId,
  onToggleExpand,
  onSelectDoc,
  onAddSubPageUnder,
  onContextMenu,
  onPinDoc,
  onShareDoc,
  onHistoryDoc,
  onDeleteDoc,
}: TreeSidebarNodeProps) {
  const isExpanded = expandedIds.has(doc.id)
  const canHaveChildren = level < MAX_DEPTH
  const hasChildren = (doc.childCount ?? 0) > 0
  const canExpand = canHaveChildren && hasChildren
  const isSelected = selectedDocId === doc.id
  const { data: children, isLoading: childrenLoading } = useDocChildren(isExpanded ? doc.id : null)
  const linkCtxMenu = useDocContextMenu()

  return (
    <>
      <div
        className={`group relative flex items-center gap-1 pr-1.5 py-1 rounded-md cursor-pointer transition-colors ${isSelected ? 'bg-warm' : 'hover:bg-surface'}`}
        style={{ paddingLeft: `${6 + (level - 1) * 14}px` }}
        onClick={() => onSelectDoc(doc.id)}
        onContextMenu={(e) => linkCtxMenu.open(doc, e)}
      >
        {canExpand ? (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onToggleExpand(doc.id)
            }}
            className="text-muted hover:text-ink shrink-0 flex items-center justify-center w-4 h-4"
            aria-label={isExpanded ? 'Collapse' : 'Expand'}
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                transition: 'transform 150ms ease',
              }}
            >
              <polyline points="9 6 15 12 9 18" />
            </svg>
          </button>
        ) : (
          <span className="w-4 h-4 shrink-0" aria-hidden />
        )}

        <Svg size={14} cls="text-muted shrink-0" stroke={1.75}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </Svg>

        <span
          className={`text-sm truncate flex-1 ${isSelected ? 'font-medium text-ink' : 'text-ink/80'}`}
        >
          {doc.title || 'Untitled'}
        </span>

        {doc.isPinned && (
          <svg
            width="10"
            height="10"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="text-yellow-500 shrink-0"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        )}

        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
          {canHaveChildren && (
            <button
              data-manage="docs"
              onClick={(e) => {
                e.stopPropagation()
                onAddSubPageUnder(doc.id)
              }}
              className="text-muted hover:text-ink p-0.5 rounded hover:bg-white/60"
              title="Add sub-page"
            >
              <Svg size={12}>
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </Svg>
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation()
              onContextMenu(e, doc)
            }}
            className="text-muted hover:text-ink p-0.5 rounded hover:bg-white/60"
            title="More"
          >
            <Svg size={12}>
              <circle cx="12" cy="12" r="1" />
              <circle cx="19" cy="12" r="1" />
              <circle cx="5" cy="12" r="1" />
            </Svg>
          </button>
        </div>
      </div>

      {isExpanded && childrenLoading && (
        <div
          style={{ paddingLeft: `${6 + level * 14 + 20}px` }}
          className="py-1 text-xs text-muted"
        >
          Loading…
        </div>
      )}

      {isExpanded &&
        children &&
        children.map((child) => (
          <TreeSidebarNode
            key={child.id}
            doc={child}
            level={level + 1}
            selectedDocId={selectedDocId}
            expandedIds={expandedIds}
            currentUserId={currentUserId}
            onToggleExpand={onToggleExpand}
            onSelectDoc={onSelectDoc}
            onAddSubPageUnder={onAddSubPageUnder}
            onContextMenu={onContextMenu}
            onPinDoc={onPinDoc}
            onShareDoc={onShareDoc}
            onHistoryDoc={onHistoryDoc}
            onDeleteDoc={onDeleteDoc}
          />
        ))}

      {linkCtxMenu.target && (
        <DocContextMenu
          doc={linkCtxMenu.target.doc}
          position={linkCtxMenu.target.position}
          canEdit={true}
          currentUserId={currentUserId}
          onClose={linkCtxMenu.close}
          onPin={onPinDoc}
          onShare={onShareDoc}
          onHistory={onHistoryDoc}
          onDelete={onDeleteDoc}
        />
      )}
    </>
  )
}
