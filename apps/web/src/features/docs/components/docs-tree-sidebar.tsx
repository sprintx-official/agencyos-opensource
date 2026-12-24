import React, { useState, useEffect, useRef } from 'react'
import type { DocInfo } from '@agencyos/types'
import { useDocBreadcrumbs, useDocChildren } from '../hooks/use-doc-tree'
import { useDoc } from '../hooks/use-docs'
import { TreeSidebarNode } from './docs-tree-sidebar-node'
import { Svg } from './docs-tree-icon'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'

interface DocsTreeSidebarProps {
  selectedDocId: string | null
  selectedDocData: DocInfo | undefined
  collapsed: boolean
  isCreatePending: boolean
  isDeletePending: boolean
  currentUserId?: string
  onToggleCollapse: () => void
  onSelectDoc: (id: string) => void
  onAddSubPageUnder: (parentId: string) => void
  onDeleteDoc: (id: string) => void
  onPinDoc: (id: string, isPinned: boolean) => void
  onShareDoc?: (id: string) => void
  onHistoryDoc?: (id: string) => void
}

export function DocsTreeSidebar({
  selectedDocId,
  selectedDocData,
  collapsed,
  isCreatePending,
  isDeletePending,
  currentUserId,
  onToggleCollapse,
  onSelectDoc,
  onAddSubPageUnder,
  onDeleteDoc,
  onPinDoc,
  onShareDoc,
  onHistoryDoc,
}: DocsTreeSidebarProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [ctxMenu, setCtxMenu] = useState<{ doc: DocInfo; x: number; y: number } | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const ctxMenuPosition = ctxMenu ? { x: ctxMenu.x, y: ctxMenu.y } : null
  const ctxMenuAdjusted = useClampToViewport(menuRef, ctxMenuPosition)

  const { data: breadcrumbs } = useDocBreadcrumbs(selectedDocId)
  const rootId = breadcrumbs && breadcrumbs.length > 0 ? breadcrumbs[0].id : selectedDocId
  const isRootTheSelected = rootId === selectedDocId
  const { data: fetchedRoot } = useDoc(!isRootTheSelected ? rootId : null)
  const root = isRootTheSelected ? selectedDocData : fetchedRoot
  const { data: rootChildren } = useDocChildren(rootId)

  useEffect(() => {
    if (!breadcrumbs) return
    setExpandedIds((prev) => {
      const next = new Set(prev)
      breadcrumbs.forEach((c) => next.add(c.id))
      return next
    })
  }, [breadcrumbs])

  useEffect(() => {
    if (!ctxMenu) return
    function onDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setCtxMenu(null)
        setDeleteConfirmId(null)
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [ctxMenu])

  function handleToggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function openMenu(e: React.MouseEvent, doc: DocInfo) {
    e.preventDefault()
    setCtxMenu({ doc, x: e.clientX, y: e.clientY })
    setDeleteConfirmId(null)
  }

  function closeMenu() {
    setCtxMenu(null)
    setDeleteConfirmId(null)
  }

  const ctxDoc = ctxMenu?.doc ?? null

  if (!rootChildren?.length) {
    return null
  }

  if (collapsed) {
    return (
      <div className="hidden md:flex flex-col items-center border-r border-border shrink-0 w-10">
        <button
          onClick={onToggleCollapse}
          className="p-2.5 text-muted hover:text-ink transition-colors"
          title="Show sidebar"
        >
          <Svg>
            <polyline points="9 6 15 12 9 18" />
          </Svg>
        </button>
      </div>
    )
  }

  const rootTitle = root?.title || 'Doc'

  return (
    <>
      <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-border shrink-0 flex flex-col">
        <div className="px-3 pt-3 pb-2 border-b border-border">
          <div className="flex items-center gap-1 text-[11px] text-muted mb-2">
            <span>Docs</span>
            <span className="opacity-50">/</span>
            <Svg size={11} cls="text-accent" stroke={1.75}>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </Svg>
            <span className="text-ink font-medium truncate">{rootTitle}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink truncate">{rootTitle}</h2>
            <button
              onClick={onToggleCollapse}
              className="hidden md:block text-muted hover:text-ink transition-colors p-0.5 shrink-0"
              title="Hide sidebar"
            >
              <Svg size={14}>
                <polyline points="15 18 9 12 15 6" />
                <polyline points="19 18 13 12 19 6" />
              </Svg>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-1.5 py-2">
          <p className="text-[10px] uppercase tracking-wider text-muted font-medium px-2 pb-1">
            Pages
          </p>

          {rootChildren?.map((child) => (
            <TreeSidebarNode
              key={child.id}
              doc={child}
              level={1}
              selectedDocId={selectedDocId}
              expandedIds={expandedIds}
              currentUserId={currentUserId}
              onToggleExpand={handleToggleExpand}
              onSelectDoc={onSelectDoc}
              onAddSubPageUnder={onAddSubPageUnder}
              onContextMenu={openMenu}
              onPinDoc={onPinDoc}
              onShareDoc={onShareDoc}
              onHistoryDoc={onHistoryDoc}
              onDeleteDoc={onDeleteDoc}
            />
          ))}

          {rootId && (
            <button
              data-manage="docs"
              onClick={() => onAddSubPageUnder(rootId)}
              disabled={isCreatePending}
              className="w-full flex items-center gap-1.5 text-sm text-muted hover:text-ink hover:bg-surface py-1 px-2 rounded-md transition-colors disabled:opacity-50 mt-1"
            >
              <Svg size={12}>
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </Svg>
              {isCreatePending ? 'Adding…' : 'Add page'}
            </button>
          )}
        </div>
      </div>

      {ctxMenu && ctxDoc && (
        <div
          ref={menuRef}
          className="fixed z-50 bg-white border border-border rounded-lg shadow-lg py-1 w-40"
          style={{
            top: ctxMenuAdjusted?.top ?? ctxMenu.y,
            left: ctxMenuAdjusted?.left ?? ctxMenu.x,
          }}
        >
          <button
            data-manage="docs"
            onClick={() => {
              onAddSubPageUnder(ctxDoc.id)
              closeMenu()
            }}
            className="w-full text-left px-3 py-1.5 text-sm hover:bg-surface transition-colors flex items-center gap-2"
          >
            <Svg size={12} cls="text-muted">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </Svg>
            Add sub-page
          </button>
          <button
            data-manage="docs"
            onClick={() => {
              onPinDoc(ctxDoc.id, !ctxDoc.isPinned)
              closeMenu()
            }}
            className="w-full text-left px-3 py-1.5 text-sm hover:bg-surface transition-colors flex items-center gap-2"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill={ctxDoc.isPinned ? 'none' : 'currentColor'}
              stroke="currentColor"
              strokeWidth="1.5"
              className="text-yellow-500"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            {ctxDoc.isPinned ? 'Unpin' : 'Pin'}
          </button>
          {onShareDoc && (
            <button
              data-manage="docs"
              onClick={() => {
                onShareDoc(ctxDoc.id)
                closeMenu()
              }}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-surface transition-colors flex items-center gap-2"
            >
              <Svg size={12} cls="text-muted">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </Svg>
              Share
            </button>
          )}
          {onHistoryDoc && (
            <button
              onClick={() => {
                onHistoryDoc(ctxDoc.id)
                closeMenu()
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm transition-colors hover:bg-surface"
            >
              <Svg size={12} cls="text-muted">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
                <path d="M12 7v5l3 2" />
              </Svg>
              Version history
            </button>
          )}
          {deleteConfirmId === ctxDoc.id ? (
            <div className="px-3 py-1.5 border-t border-border">
              <p className="text-xs text-ink mb-1.5">Delete this doc?</p>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    onDeleteDoc(ctxDoc.id)
                    closeMenu()
                  }}
                  disabled={isDeletePending}
                  className="text-xs px-2 py-0.5 bg-red-600 text-white rounded font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
                >
                  {isDeletePending ? '...' : 'Delete'}
                </button>
                <button
                  onClick={() => setDeleteConfirmId(null)}
                  className="text-xs text-muted hover:text-ink transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              data-manage="docs"
              onClick={() => setDeleteConfirmId(ctxDoc.id)}
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-surface transition-colors text-red-600 flex items-center gap-2 border-t border-border"
            >
              <Svg size={12} cls="stroke-[1.5]">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </Svg>
              Delete
            </button>
          )}
        </div>
      )}
    </>
  )
}
