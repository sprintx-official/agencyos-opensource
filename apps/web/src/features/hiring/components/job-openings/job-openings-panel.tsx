import { useEffect, useRef, useState } from 'react'
import { Eye, Pencil, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useClampToViewport } from '@/shared/hooks/use-clamp-to-viewport'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { ConfirmModal } from '@/shared/components/checklist'
import { extractErrorMessage } from '@/shared/lib/api'
import { JOB_OPENING_STATUS_TAG_COLORS } from '@/shared/lib/constants'
import { useJobOpenings, usePositions, useDeleteJobOpening } from '../../api'
import type { JobOpeningDTO, JobOpeningStatus } from '../../types'
import { JobOpeningFormDialog } from './job-opening-form-dialog'
import { JobOpeningDetailModal } from './job-opening-detail-modal'
import { HiringFilterPopover } from '../hiring-filter-popover'

const STATUS_LABEL: Record<JobOpeningStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  CLOSED: 'Closed',
}

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
  { value: 'CLOSED', label: 'Closed' },
]

function formatDate(value: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function StatusBadge({ status }: { status: JobOpeningStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
        JOB_OPENING_STATUS_TAG_COLORS[status] ?? 'bg-warm text-muted'
      }`}
    >
      {STATUS_LABEL[status]}
    </span>
  )
}

const MENU_ITEM =
  'w-full text-left px-3 py-1.5 text-xs hover:bg-warm flex items-center gap-2.5 disabled:text-muted/50 disabled:hover:bg-transparent disabled:cursor-not-allowed'

function RowContextMenu({
  pos,
  onClose,
  onOpen,
  onEdit,
  onDelete,
}: {
  pos: { x: number; y: number }
  onClose: () => void
  onOpen: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const adjusted = useClampToViewport(ref, pos)

  useClickOutside(ref, onClose)
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [onClose])

  const run = (fn: () => void) => {
    fn()
    onClose()
  }

  return (
    <div
      ref={ref}
      role="menu"
      className="fixed z-50 w-48 bg-white border border-border rounded-lg shadow-md py-1"
      style={{ left: adjusted?.left ?? pos.x, top: adjusted?.top ?? pos.y }}
    >
      <button className={MENU_ITEM} onClick={() => run(onOpen)}>
        Open
      </button>
      <button data-manage="hiring" className={MENU_ITEM} onClick={() => run(onEdit)}>
        Edit
      </button>
      <div className="border-t border-border my-1" />
      <button
        data-manage="hiring"
        className={`${MENU_ITEM} text-red-600 hover:bg-red-50`}
        onClick={() => run(onDelete)}
      >
        Delete
      </button>
    </div>
  )
}

export function JobOpeningsPanel() {
  const [status, setStatus] = useState<JobOpeningStatus | undefined>(undefined)
  const [positionId, setPositionId] = useState<string | undefined>(undefined)
  const [q, setQ] = useState('')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editJob, setEditJob] = useState<JobOpeningDTO | null>(null)
  const [deleteJob, setDeleteJob] = useState<JobOpeningDTO | null>(null)
  const [menu, setMenu] = useState<{ job: JobOpeningDTO; pos: { x: number; y: number } } | null>(
    null,
  )

  const del = useDeleteJobOpening()
  const { data: positions } = usePositions()
  const { data, isLoading } = useJobOpenings({
    status,
    positionId,
    q: q.trim() || undefined,
  })
  const rows = data ?? []

  const positionOptions = (positions ?? []).map((p) => ({ value: p.id, label: p.title }))

  async function confirmDelete() {
    if (!deleteJob) return
    try {
      await del.mutateAsync(deleteJob.id)
      toast.success('Job opening deleted')
      setDeleteJob(null)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed'))
    }
  }

  return (
    <div className="flex flex-col gap-4 min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          data-manage="hiring"
          type="button"
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center bg-accent text-white hover:bg-accent/90 rounded-lg h-9 px-4 text-sm font-medium cursor-pointer shrink-0"
        >
          + Add Job Opening
        </button>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted/70 pointer-events-none">
              <Search size={14} />
            </span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search job openings or code…"
              className="h-9 w-56 sm:w-64 pl-8 pr-3 text-sm rounded-md border border-border bg-white text-ink placeholder:text-muted/70 focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <HiringFilterPopover
            label="Status"
            allLabel="All statuses"
            options={STATUS_OPTIONS}
            value={status}
            onChange={(v) => setStatus(v as JobOpeningStatus | undefined)}
          />
          <HiringFilterPopover
            label="Position"
            allLabel="All positions"
            options={positionOptions}
            value={positionId}
            onChange={setPositionId}
          />
        </div>
      </div>

      <div className="bg-white border border-border rounded-xl overflow-hidden">
        <div className="overflow-auto max-h-[calc(100dvh-18rem)]">
          <table className="w-full min-w-225">
            <thead>
              <tr className="bg-surface border-b border-border text-left">
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Code
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Position
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Qty
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Status
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Candidates
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Deadline
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center text-muted text-sm">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 px-5 text-center">
                    <p className="text-sm text-ink font-medium">No job openings</p>
                    <p className="text-xs text-muted mt-1">
                      Create one to start tracking candidates.
                    </p>
                  </td>
                </tr>
              ) : (
                rows.map((j) => (
                  <tr
                    key={j.id}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setMenu({ job: j, pos: { x: e.clientX, y: e.clientY } })
                    }}
                    className="border-b border-border last:border-b-0 hover:bg-warm/40 transition-colors"
                  >
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span className="text-xs font-medium text-ink tabular-nums">{j.jobCode}</span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="text-sm font-semibold text-ink truncate min-w-0 max-w-64">
                        {j.positionTitle ?? '—'}
                      </div>
                      {j.department && (
                        <div className="text-xs text-muted truncate min-w-0 max-w-64">
                          {j.department}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span className="text-sm tabular-nums text-ink">{j.quantity}</span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <StatusBadge status={j.status} />
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span className="text-sm tabular-nums text-ink">{j.candidatesCount}</span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <span className="text-xs text-muted">{formatDate(j.deadline)}</span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          title="View job opening"
                          aria-label="View job opening"
                          onClick={() => setDetailId(j.id)}
                          className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          data-manage="hiring"
                          type="button"
                          title="Edit job opening"
                          aria-label="Edit job opening"
                          onClick={() => setEditJob(j)}
                          className="text-muted hover:text-ink hover:bg-warm rounded p-1.5 transition-colors cursor-pointer"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          data-manage="hiring"
                          type="button"
                          title="Delete job opening"
                          aria-label="Delete job opening"
                          onClick={() => setDeleteJob(j)}
                          className="text-muted hover:text-red-600 hover:bg-red-50 rounded p-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {menu && (
        <RowContextMenu
          pos={menu.pos}
          onClose={() => setMenu(null)}
          onOpen={() => setDetailId(menu.job.id)}
          onEdit={() => setEditJob(menu.job)}
          onDelete={() => setDeleteJob(menu.job)}
        />
      )}

      <JobOpeningFormDialog open={formOpen} onClose={() => setFormOpen(false)} />
      <JobOpeningFormDialog
        open={!!editJob}
        onClose={() => setEditJob(null)}
        jobOpening={editJob}
      />

      <ConfirmModal
        open={!!deleteJob}
        onClose={() => setDeleteJob(null)}
        onConfirm={confirmDelete}
        pending={del.isPending}
        title="Delete job opening?"
        message="This permanently removes the job opening and unlinks its candidates."
        confirmLabel="Delete"
        danger
      />

      {detailId && (
        <JobOpeningDetailModal jobOpeningId={detailId} onClose={() => setDetailId(null)} />
      )}
    </div>
  )
}
