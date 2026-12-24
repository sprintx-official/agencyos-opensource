import { useState, useMemo, useEffect, useRef } from 'react'
import { ConfirmModal } from '@/shared/components/checklist/confirm-modal'
import {
  useDocAccountsList,
  useDocProjects,
  type DocAccountOption,
  type DocProjectOption,
} from '../hooks/use-doc-lookups'

type ProjectOption = DocProjectOption
type AccountOption = DocAccountOption

interface DocLinkPopoverProps {
  open: boolean
  currentProjectId: string | null
  currentAccountId: string | null
  onClose: () => void
  onApply: (next: { projectId: string | null; accountId: string | null }) => void
}

export function DocLinkPopover({
  open,
  currentProjectId,
  currentAccountId,
  onClose,
  onApply,
}: DocLinkPopoverProps) {
  const [search, setSearch] = useState('')
  const [pendingMove, setPendingMove] = useState<{
    project: ProjectOption
    message: string
  } | null>(null)
  const popRef = useRef<HTMLDivElement>(null)

  const { data: projects = [] } = useDocProjects(open)
  const { data: accounts = [] } = useDocAccountsList(open)

  const q = search.trim().toLowerCase()
  const filteredProjects = useMemo(
    () => (q ? projects.filter((p) => p.name.toLowerCase().includes(q)) : projects),
    [projects, q],
  )
  const filteredAccounts = useMemo(
    () => (q ? accounts.filter((a) => a.name.toLowerCase().includes(q)) : accounts),
    [accounts, q],
  )

  useEffect(() => {
    if (!open) return
    const onMouseDown = (e: MouseEvent) => {
      if (pendingMove) return
      if (popRef.current && !popRef.current.contains(e.target as Node)) onClose()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose, pendingMove])

  if (!open) return null

  const handlePickProject = (project: ProjectOption) => {
    const movingClient =
      currentAccountId && currentAccountId !== project.accountId
        ? accounts.find((a) => a.id === currentAccountId)?.name
        : null
    if (movingClient) {
      const newClient = accounts.find((a) => a.id === project.accountId)?.name ?? 'another client'
      setPendingMove({
        project,
        message: `This will move the doc from ${movingClient} to ${newClient}. Continue?`,
      })
      return
    }
    applyProject(project)
  }

  const applyProject = (project: ProjectOption) => {
    onApply({ projectId: project.id, accountId: project.accountId })
    onClose()
  }

  const handlePickAccount = (account: AccountOption) => {
    onApply({ projectId: null, accountId: account.id })
    onClose()
  }

  const handleUnlink = () => {
    onApply({ projectId: null, accountId: null })
    onClose()
  }

  const hasLink = !!currentProjectId || !!currentAccountId

  return (
    <>
      <div
        ref={popRef}
        className="absolute z-20 mt-1 w-72 bg-white border border-border rounded-lg shadow-md"
        role="menu"
        aria-label="Link doc to project or client"
      >
        <div className="p-2 border-b border-border">
          <input
            type="text"
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or clients…"
            className="w-full text-xs bg-transparent outline-none placeholder:text-muted"
          />
        </div>

        <div className="max-h-72 overflow-y-auto">
          <div className="px-2 pt-2 pb-1 text-[10px] uppercase tracking-wide text-muted">
            Projects
          </div>
          {filteredProjects.length === 0 ? (
            <div className="px-3 py-2 text-xs text-muted">No matches</div>
          ) : (
            filteredProjects.map((p) => {
              const clientName = accounts.find((a) => a.id === p.accountId)?.name
              const isCurrent = p.id === currentProjectId
              return (
                <button
                  key={p.id}
                  onClick={() => handlePickProject(p)}
                  className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex flex-col ${
                    isCurrent ? 'bg-warm/50' : ''
                  }`}
                >
                  <span className="text-ink">{p.name}</span>
                  {clientName && (
                    <span className="text-[10px] text-muted">Client: {clientName}</span>
                  )}
                </button>
              )
            })
          )}

          <div className="px-2 pt-3 pb-1 text-[10px] uppercase tracking-wide text-muted border-t border-border">
            Clients
          </div>
          {filteredAccounts.length === 0 ? (
            <div className="px-3 py-2 text-xs text-muted">No matches</div>
          ) : (
            filteredAccounts.map((a) => {
              const isCurrent = !currentProjectId && a.id === currentAccountId
              return (
                <button
                  key={a.id}
                  onClick={() => handlePickAccount(a)}
                  className={`w-full text-left px-3 py-1.5 text-xs hover:bg-warm ${
                    isCurrent ? 'bg-warm/50' : ''
                  }`}
                >
                  {a.name}
                </button>
              )
            })
          )}
        </div>

        {hasLink && (
          <button
            data-manage="docs"
            onClick={handleUnlink}
            className="w-full text-left px-3 py-2 text-xs text-red-600 hover:bg-red-50 border-t border-border"
          >
            Unlink
          </button>
        )}
      </div>
      <ConfirmModal
        open={pendingMove !== null}
        onClose={() => setPendingMove(null)}
        onConfirm={() => {
          if (pendingMove) applyProject(pendingMove.project)
          setPendingMove(null)
        }}
        title="Move doc"
        message={pendingMove?.message ?? ''}
        confirmLabel="Move"
      />
    </>
  )
}
