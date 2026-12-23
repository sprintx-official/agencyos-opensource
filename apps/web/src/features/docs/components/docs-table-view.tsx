import React from 'react'
import type { DocInfo } from '@agencyos/types'
import { timeAgo } from '@/shared/lib/utils'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useDocContextMenu } from '../hooks/use-doc-context-menu'
import { DocContextMenu } from './doc-context-menu'

const TAG_COLORS = [
  { bg: '#F5F0EB', text: '#2D2D2A' },
  { bg: '#EAF0FB', text: '#1A4080' },
  { bg: '#EDFAF3', text: '#166534' },
  { bg: '#FEF9C3', text: '#854D0E' },
  { bg: '#FCE7F3', text: '#831843' },
  { bg: '#EDE9FE', text: '#4C1D95' },
]

function tagColorFor(name: string): { bg: string; text: string } {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

function Svg({
  size = 14,
  cls = '',
  children,
}: {
  size?: number
  cls?: string
  children: React.ReactNode
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cls}
    >
      {children}
    </svg>
  )
}

interface DocsTableViewProps {
  docs: DocInfo[]
  currentUserId?: string
  onSelectDoc: (id: string) => void
  onPinDoc: (id: string, isPinned: boolean) => void
  onShareDoc?: (id: string) => void
  onHistoryDoc?: (id: string) => void
  canShowHistory?: (doc: DocInfo) => boolean
  onDeleteDoc: (id: string) => void
  isDeletePending: boolean
}

export function DocsTableView({
  docs,
  currentUserId,
  onSelectDoc,
  onPinDoc,
  onShareDoc,
  onHistoryDoc,
  canShowHistory,
  onDeleteDoc,
}: DocsTableViewProps) {
  const linkCtxMenu = useDocContextMenu()

  return (
    <>
      <div className="bg-white border border-border rounded-xl overflow-hidden">
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.5fr)_auto_auto] gap-3 px-4 py-2 border-b border-border text-[11px] uppercase tracking-wider text-muted font-medium bg-surface">
          <div>Name</div>
          <div>Owner</div>
          <div>Tags</div>
          <div className="text-right">Shared</div>
          <div className="text-right min-w-[80px]">Updated</div>
        </div>
        <div className="divide-y divide-border">
          {docs.map((doc) => {
            const owner = doc.createdBy
            const ownerName = owner ? `${owner.firstName} ${owner.lastName}` : 'Unknown'
            const isOwner = currentUserId && owner?.id === currentUserId
            const sharedCount = doc.shares?.length ?? 0
            return (
              <button
                key={doc.id}
                onClick={() => onSelectDoc(doc.id)}
                onContextMenu={(e) => linkCtxMenu.open(doc, e)}
                className="w-full grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.5fr)_auto_auto] gap-3 items-center px-4 py-2.5 text-left hover:bg-surface transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {doc.isPinned ? (
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="text-yellow-500 shrink-0"
                    >
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  ) : (
                    <Svg size={14} cls="text-muted shrink-0">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </Svg>
                  )}
                  <span className="text-sm text-ink truncate">{doc.title || 'Untitled Doc'}</span>
                </div>

                <div className="flex items-center gap-1.5 min-w-0">
                  <UserAvatar
                    name={ownerName}
                    src={owner?.avatarUrl}
                    userId={owner?.id}
                    size="xs"
                  />
                  <span className="text-xs text-muted truncate">{isOwner ? 'You' : ownerName}</span>
                </div>

                <div className="flex flex-wrap gap-1 min-w-0">
                  {(doc.tags ?? []).slice(0, 3).map((t) => {
                    const c = tagColorFor(t.name)
                    return (
                      <span
                        key={t.id}
                        className="text-[10px] px-1.5 py-0.5 rounded-full font-medium whitespace-nowrap"
                        style={{ backgroundColor: c.bg, color: c.text }}
                      >
                        {t.name}
                      </span>
                    )
                  })}
                  {(doc.tags?.length ?? 0) > 3 && (
                    <span className="text-[10px] text-muted px-1">
                      +{(doc.tags?.length ?? 0) - 3}
                    </span>
                  )}
                </div>

                <div className="text-xs text-muted text-right tabular-nums">
                  {sharedCount > 0 ? (
                    <span className="flex items-center gap-0.5 justify-end">
                      <Svg size={10}>
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                      </Svg>
                      {sharedCount}
                    </span>
                  ) : doc.isPublic ? (
                    <span className="text-[10px]">Public</span>
                  ) : (
                    <span className="opacity-40">—</span>
                  )}
                </div>

                <div className="text-xs text-muted text-right whitespace-nowrap min-w-[80px]">
                  {timeAgo(doc.updatedAt)}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {linkCtxMenu.target && (
        <DocContextMenu
          doc={linkCtxMenu.target.doc}
          position={linkCtxMenu.target.position}
          canEdit={true}
          currentUserId={currentUserId}
          onClose={linkCtxMenu.close}
          onPin={onPinDoc}
          onShare={onShareDoc}
          onHistory={canShowHistory?.(linkCtxMenu.target.doc) ? onHistoryDoc : undefined}
          onDelete={onDeleteDoc}
        />
      )}
    </>
  )
}
