import React, { useMemo } from 'react'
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

function stripHtml(html: string): string {
  if (!html) return ''
  return html
    .replace(/<[^>]*>?/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

interface DocsGridViewProps {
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

export function DocsGridView({
  docs,
  currentUserId,
  onSelectDoc,
  onPinDoc,
  onShareDoc,
  onHistoryDoc,
  canShowHistory,
  onDeleteDoc,
}: DocsGridViewProps) {
  const linkCtxMenu = useDocContextMenu()

  const previews = useMemo(() => {
    const map = new Map<string, string>()
    for (const doc of docs) {
      map.set(doc.id, stripHtml(doc.content).slice(0, 140))
    }
    return map
  }, [docs])

  return (
    <>
      <div className="@container">
        <div className="grid grid-cols-1 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4 gap-3">
          {docs.map((doc) => {
            const owner = doc.createdBy
            const ownerName = owner ? `${owner.firstName} ${owner.lastName}` : 'Unknown'
            const isOwner = currentUserId && owner?.id === currentUserId
            const sharedCount = doc.shares?.length ?? 0
            const preview = previews.get(doc.id) ?? ''
            return (
              <button
                key={doc.id}
                onClick={() => onSelectDoc(doc.id)}
                onContextMenu={(e) => linkCtxMenu.open(doc, e)}
                className="group relative text-left bg-white border border-border rounded-xl p-4 hover:border-ink/30 hover:shadow-sm transition-all flex flex-col min-h-[180px]"
              >
                {doc.isPinned && (
                  <div className="absolute top-3 right-3 text-yellow-500">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                  </div>
                )}

                <div className="flex items-start gap-2 mb-2 pr-6">
                  <Svg size={16} cls="text-muted shrink-0 mt-0.5">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </Svg>
                  <h3 className="font-medium text-ink text-sm line-clamp-2 leading-snug">
                    {doc.title || 'Untitled Doc'}
                  </h3>
                </div>

                <p className="text-xs text-muted line-clamp-3 mb-3 flex-1">
                  {preview || <span className="italic opacity-60">Empty document</span>}
                </p>

                {doc.tags && doc.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {doc.tags.slice(0, 3).map((t) => {
                      const c = tagColorFor(t.name)
                      return (
                        <span
                          key={t.id}
                          className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                          style={{ backgroundColor: c.bg, color: c.text }}
                        >
                          {t.name}
                        </span>
                      )
                    })}
                    {doc.tags.length > 3 && (
                      <span className="text-[10px] text-muted px-1">+{doc.tags.length - 3}</span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <UserAvatar
                      name={ownerName}
                      src={owner?.avatarUrl}
                      userId={owner?.id}
                      size="xs"
                    />
                    <span className="text-[11px] text-muted truncate">
                      {isOwner ? 'You' : ownerName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-muted shrink-0">
                    {sharedCount > 0 && (
                      <span
                        className="flex items-center gap-0.5"
                        title={`Shared with ${sharedCount}`}
                      >
                        <Svg size={10}>
                          <circle cx="18" cy="5" r="3" />
                          <circle cx="6" cy="12" r="3" />
                          <circle cx="18" cy="19" r="3" />
                          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                        </Svg>
                        {sharedCount}
                      </span>
                    )}
                    {doc.isPublic && (
                      <span title="Public">
                        <Svg size={10}>
                          <circle cx="12" cy="12" r="10" />
                          <line x1="2" y1="12" x2="22" y2="12" />
                          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                        </Svg>
                      </span>
                    )}
                    <span>{timeAgo(doc.updatedAt)}</span>
                  </div>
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
