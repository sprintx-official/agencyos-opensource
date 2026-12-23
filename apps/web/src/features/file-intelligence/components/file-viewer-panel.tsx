import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { filesApi } from '@/features/files/api/files-api'
import type { FileRecord } from '@/features/files/types'
import { fetchExtractionAudit, fetchExtractionContent } from '../api'
import { ExtractionStatusPill } from './extraction-status-pill'
import { ViewerContentTab } from './viewer-content-tab'
import type { AuditEntry, ExtractionStatusUi } from '../types'

interface Sibling {
  id: string
  name: string
  mime: string
  childCount: number
}

interface Props {
  attachmentId: string
  fileName: string
  mimeType: string
  childCount?: number
  initialTab?: Tab
  siblings?: Sibling[]
  onClose: () => void
}

interface StackFrame {
  id: string
  name: string
  mime: string
  hasChildren: boolean
}

type Tab = 'content' | 'audit'

export function FileViewerPanel({
  attachmentId,
  fileName,
  mimeType,
  childCount = 0,
  initialTab = 'content',
  siblings = [],
  onClose,
}: Props) {
  const [stack, setStack] = useState<StackFrame[]>([
    { id: attachmentId, name: fileName, mime: mimeType, hasChildren: childCount > 0 },
  ])
  const current = stack[stack.length - 1]
  const goBack = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s))
  const drillInto = (frame: StackFrame) => setStack((s) => [...s, frame])

  // Keyboard navigation: Escape closes, arrows navigate siblings
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        return
      }
      if (siblings.length === 0) return
      const isNext = e.key === 'ArrowDown' || e.key === 'ArrowRight'
      const isPrev = e.key === 'ArrowUp' || e.key === 'ArrowLeft'
      if (!isNext && !isPrev) return
      e.preventDefault()
      const rootId = stack[0].id
      const idx = siblings.findIndex((s) => s.id === rootId)
      if (idx === -1) return
      const next = isNext ? idx + 1 : idx - 1
      if (next < 0 || next >= siblings.length) return
      const sib = siblings[next]
      setStack([{ id: sib.id, name: sib.name, mime: sib.mime, hasChildren: sib.childCount > 0 }])
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose, siblings, stack])

  return (
    <aside
      role="dialog"
      aria-label="File viewer"
      className="fixed inset-y-0 right-0 w-[680px] max-w-full bg-white border-l border-border shadow-2xl z-40 flex flex-col"
    >
      <header className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          {stack.length > 1 && (
            <button
              onClick={goBack}
              className="text-muted hover:text-ink px-1"
              aria-label="Back"
              title="Back"
            >
              ←
            </button>
          )}
          <div className="min-w-0">
            <div className="text-sm text-ink truncate">{current.name}</div>
            <div className="text-xs text-muted">{current.mime}</div>
          </div>
        </div>
        <button onClick={onClose} className="text-muted hover:text-ink px-2" aria-label="Close">
          ✕
        </button>
      </header>

      {current.hasChildren ? (
        <EntriesView parentId={current.id} onOpen={drillInto} />
      ) : (
        <FileTabs attachmentId={current.id} mimeType={current.mime} initialTab={initialTab} />
      )}
    </aside>
  )
}

function EntriesView({
  parentId,
  onOpen,
}: {
  parentId: string
  onOpen: (frame: StackFrame) => void
}) {
  const children = useQuery({
    queryKey: ['file-children', parentId],
    queryFn: () => filesApi.listChildren(parentId),
    refetchInterval: 10000,
  })

  if (children.isLoading) {
    return <div className="flex-1 p-4 text-sm text-muted">Loading entries…</div>
  }
  const items = children.data ?? []
  if (items.length === 0) {
    return <div className="flex-1 p-4 text-sm text-muted">No entries.</div>
  }

  return (
    <div className="flex-1 overflow-auto">
      <div className="px-4 py-2 text-xs uppercase tracking-wide text-muted border-b border-border">
        {items.length} {items.length === 1 ? 'entry' : 'entries'}
      </div>
      <ul>
        {items.map((c) => (
          <EntryRow key={c.id} child={c} onOpen={onOpen} />
        ))}
      </ul>
    </div>
  )
}

function EntryRow({ child, onOpen }: { child: FileRecord; onOpen: (frame: StackFrame) => void }) {
  const status = (child.extractionStatus ?? 'NOT_QUEUED') as ExtractionStatusUi
  return (
    <li>
      <button
        onClick={() =>
          onOpen({
            id: child.id,
            name: child.fileName,
            mime: child.mimeType,
            hasChildren: (child.childCount ?? 0) > 0,
          })
        }
        className="w-full flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-warm border-b border-border text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="text-sm text-ink truncate">{child.fileName}</div>
          <div className="text-xs text-muted">{child.mimeType}</div>
        </div>
        <ExtractionStatusPill status={status} errorCode={child.errorCode} />
      </button>
    </li>
  )
}

function FileTabs({
  attachmentId,
  mimeType,
  initialTab,
}: {
  attachmentId: string
  mimeType: string
  initialTab: Tab
}) {
  const [tab, setTab] = useState<Tab>(initialTab)
  const content = useQuery({
    queryKey: ['extraction-content', attachmentId],
    queryFn: () => fetchExtractionContent(attachmentId),
    refetchInterval: (qi) => {
      const s = qi.state.data?.status
      return s === 'PENDING' || s === 'PROCESSING' ? 5000 : false
    },
  })
  const audit = useQuery({
    queryKey: ['extraction-audit', attachmentId],
    queryFn: () => fetchExtractionAudit(attachmentId),
    enabled: tab === 'audit',
  })

  return (
    <>
      <nav className="flex items-center justify-between border-b border-border text-sm">
        <div className="flex">
          {(['content', 'audit'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 ${
                tab === t ? 'text-ink border-b-2 border-accent -mb-px' : 'text-muted hover:text-ink'
              }`}
            >
              {t === 'content' ? 'Content' : 'Audit log'}
            </button>
          ))}
        </div>
        {content.data && (
          <div className="px-4">
            <ExtractionStatusPill
              status={content.data.status as ExtractionStatusUi}
              errorCode={content.data.errorCode}
            />
          </div>
        )}
      </nav>

      <div className="flex-1 overflow-auto p-4">
        {tab === 'content' && <ViewerContentTab attachmentId={attachmentId} mimeType={mimeType} />}
        {tab === 'audit' && <AuditTab entries={audit.data ?? []} />}
      </div>
    </>
  )
}

function AuditTab({ entries }: { entries: AuditEntry[] }) {
  if (entries.length === 0) {
    return <div className="text-sm text-muted">No audit entries.</div>
  }
  return (
    <ul className="space-y-2 text-sm">
      {entries.map((e) => (
        <li key={e.id} className="flex justify-between border-b border-border pb-2">
          <span>
            <strong>{e.event}</strong>
            {e.errorCode && <span className="ml-2 text-tag-red-text">{e.errorCode}</span>}
          </span>
          <span className="text-muted">{new Date(e.createdAt).toLocaleString()}</span>
        </li>
      ))}
    </ul>
  )
}
