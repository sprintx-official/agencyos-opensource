import { useState, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import type { DocInfo } from '@agencyos/types'
import { useUpdateDoc } from '../hooks/use-docs'
import { DocLinkPopover } from './doc-link-popover'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { History } from 'lucide-react'

interface DocContextMenuProps {
  doc: DocInfo
  position: { x: number; y: number } | null
  canEdit: boolean
  currentUserId?: string
  onClose: () => void
  onPin?: (id: string, isPinned: boolean) => void
  onShare?: (id: string) => void
  onHistory?: (id: string) => void
  onDelete?: (id: string) => void
}

function Svg({
  size = 12,
  cls = '',
  fill = 'none',
  stroke = 2,
  children,
}: {
  size?: number
  cls?: string
  fill?: string
  stroke?: number
  children: React.ReactNode
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cls}
    >
      {children}
    </svg>
  )
}

export function DocContextMenu({
  doc,
  position,
  canEdit,
  currentUserId,
  onClose,
  onPin,
  onShare,
  onHistory,
  onDelete,
}: DocContextMenuProps) {
  const [showPicker, setShowPicker] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, position ?? null)
  const update = useUpdateDoc()
  const isSubPage = !!doc.parentId
  const linkDisabled = !canEdit || isSubPage
  const linkDisabledReason = isSubPage
    ? 'Sub-pages inherit from the top-level doc'
    : 'No edit permission'
  const isOwner = !!currentUserId && doc.createdBy?.id === currentUserId
  const showDelete = !!onDelete && isOwner
  const showExtras = !!onPin || !!onShare || (canEdit && !!onHistory) || showDelete

  useEffect(() => {
    if (!position) return
    const onMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onEsc)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onEsc)
    }
  }, [position, onClose])

  if (!position) return null

  const apply = (next: { projectId: string | null; accountId: string | null }) => {
    update.mutate(
      { docId: doc.id, data: next },
      {
        onSuccess: () =>
          toast.success(next.projectId || next.accountId ? 'Doc linked' : 'Doc unlinked'),
        onError: () => toast.error('Failed to update link'),
      },
    )
  }

  return (
    <div
      ref={ref}
      className="fixed z-50 w-44 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? position.x, top: adjusted?.top ?? position.y }}
      role="menu"
    >
      <button
        data-manage="docs"
        disabled={linkDisabled}
        onClick={() => setShowPicker(true)}
        title={linkDisabled ? linkDisabledReason : undefined}
        className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Link to project or client…
      </button>
      {(doc.projectId || doc.accountId) && !isSubPage && canEdit && (
        <button
          data-manage="docs"
          onClick={() => {
            apply({ projectId: null, accountId: null })
            onClose()
          }}
          className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"
        >
          Unlink
        </button>
      )}

      {showExtras && <div className="border-t border-border my-1" />}

      {onPin && (
        <button
          data-manage="docs"
          onClick={() => {
            onPin(doc.id, !doc.isPinned)
            onClose()
          }}
          className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2"
        >
          <Svg
            size={12}
            fill={doc.isPinned ? 'none' : 'currentColor'}
            stroke={1.5}
            cls="text-yellow-500"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </Svg>
          {doc.isPinned ? 'Unpin' : 'Pin'}
        </button>
      )}

      {onShare && (
        <button
          data-manage="docs"
          onClick={() => {
            onShare(doc.id)
            onClose()
          }}
          className="w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2"
        >
          <Svg size={12} cls="text-muted">
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
          </Svg>
          Share…
        </button>
      )}

      {canEdit && onHistory && (
        <button
          onClick={() => {
            onHistory(doc.id)
            onClose()
          }}
          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-warm"
        >
          <History className="h-3 w-3 text-muted" />
          Version history
        </button>
      )}

      {showDelete && !confirmingDelete && (
        <button
          data-manage="docs"
          onClick={() => setConfirmingDelete(true)}
          className="w-full text-left px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 flex items-center gap-2"
        >
          <Svg size={12} stroke={1.5}>
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </Svg>
          Delete
        </button>
      )}

      {showDelete && confirmingDelete && (
        <div className="px-3 py-1.5 border-t border-border">
          <p className="text-xs text-ink mb-1.5">Delete this doc? This cannot be undone.</p>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                onDelete?.(doc.id)
                onClose()
              }}
              className="text-xs px-2 py-0.5 bg-red-600 text-white rounded font-medium hover:bg-red-700 transition-colors"
            >
              Delete
            </button>
            <button
              onClick={() => setConfirmingDelete(false)}
              className="text-xs text-muted hover:text-ink transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showPicker && (
        <div className="absolute left-full top-0 ml-1">
          <DocLinkPopover
            open={showPicker}
            currentProjectId={doc.projectId ?? null}
            currentAccountId={doc.accountId ?? null}
            onClose={() => {
              setShowPicker(false)
              onClose()
            }}
            onApply={apply}
          />
        </div>
      )}
    </div>
  )
}
