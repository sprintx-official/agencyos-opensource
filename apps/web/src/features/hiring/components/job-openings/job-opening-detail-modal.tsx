import { Modal } from '@/shared/components/modal'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmModal } from '@/shared/components/checklist'
import { Mask } from '@/shared/components/money'
import { UserAvatar } from '@/shared/components/user-avatar'
import { extractErrorMessage } from '@/shared/lib/api'
import { useJobOpening, useCandidates, useDeleteJobOpening } from '../../api'
import type { CandidateDTO } from '../../types'
import { JobOpeningFormDialog } from './job-opening-form-dialog'
import { CandidateFormDrawer } from '../candidates/candidate-form-drawer'
import {
  CandidatesTable,
  ChartIcon,
  CloseIcon,
  OverviewCell,
  StatCard,
  StatusBadge,
} from './job-opening-detail-parts'
import { candidateStatusLabel, formatDate } from './job-opening-detail-utils'

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'applications', label: 'Applications' },
  { id: 'selected', label: 'Selected' },
  { id: 'statistics', label: 'Statistics' },
] as const
type TabId = (typeof TABS)[number]['id']

export function JobOpeningDetailModal({
  jobOpeningId,
  onClose,
}: {
  jobOpeningId: string
  onClose: () => void
}) {
  const navigate = useNavigate()
  const { data: job, isLoading } = useJobOpening(jobOpeningId)
  const { data: candidates, isLoading: candidatesLoading } = useCandidates({ jobOpeningId })
  const del = useDeleteJobOpening()

  const [tab, setTab] = useState<TabId>('overview')
  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editCandidate, setEditCandidate] = useState<CandidateDTO | null>(null)

  const apps = useMemo(() => candidates ?? [], [candidates])
  const selected = useMemo(() => apps.filter((c) => c.status === 'HIRED'), [apps])

  const stats = useMemo(() => {
    const quantity = job?.quantity ?? 0
    const selectedCount = selected.length
    const remaining = Math.max(0, quantity - selectedCount)
    const fill = quantity > 0 ? Math.min((selectedCount / quantity) * 100, 100) : 0
    const breakdown = new Map<CandidateDTO['status'], number>()
    for (const c of apps) breakdown.set(c.status, (breakdown.get(c.status) ?? 0) + 1)
    return {
      total: apps.length,
      selectedCount,
      filled: selectedCount,
      remaining,
      fill,
      breakdown: [...breakdown.entries()],
    }
  }, [apps, selected, job])

  async function handleDelete() {
    try {
      await del.mutateAsync(jobOpeningId)
      toast.success('Job opening deleted')
      setConfirmDelete(false)
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed'))
    }
  }

  const tabCount: Partial<Record<TabId, number>> = {
    applications: stats.total,
    selected: stats.selectedCount,
  }

  return (
    <>
      <Modal
        open
        onClose={onClose}
        unstyled
        ariaLabel="Job opening details"
        className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/40 sm:items-center sm:p-6"
      >
        <div className="flex h-full w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[88vh] sm:w-[92vw] sm:max-w-225 sm:rounded-2xl">
          <div className="shrink-0 border-b border-border px-6 sm:px-7 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-semibold text-ink tabular-nums">
                    {job?.jobCode ?? '—'}
                  </h2>
                  {job && <StatusBadge status={job.status} />}
                </div>
                <p className="text-sm text-muted mt-0.5 truncate">{job?.positionTitle ?? '—'}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {job && (
                  <>
                    <button
                      data-manage="hiring"
                      type="button"
                      onClick={() => setEditOpen(true)}
                      className="inline-flex items-center gap-1.5 border border-border text-ink hover:bg-warm rounded-lg h-9 px-2.5 sm:px-3 text-sm cursor-pointer"
                    >
                      <Pencil size={14} />
                      <span className="hidden sm:inline">Edit</span>
                    </button>
                    <button
                      data-manage="hiring"
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 border border-red-200 text-red-600 hover:bg-red-50 rounded-lg h-9 px-2.5 sm:px-3 text-sm cursor-pointer"
                    >
                      <Trash2 size={14} />
                      <span className="hidden sm:inline">Delete</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="p-2 text-muted hover:text-ink hover:bg-warm rounded-lg cursor-pointer transition-colors"
                >
                  <CloseIcon />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-surface p-1 sm:flex">
              {TABS.map((t) => {
                const active = tab === t.id
                const count = tabCount[t.id]
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer sm:flex-1 ${
                      active ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {t.id === 'statistics' && <ChartIcon />}
                    {t.label}
                    {count !== undefined && (
                      <span className="inline-flex items-center justify-center rounded-full bg-warm text-muted text-[11px] font-semibold min-w-4.5 px-1.5 tabular-nums">
                        {count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-6 sm:px-7 py-5">
            {isLoading || !job ? (
              <div className="text-sm text-muted py-12 text-center">Loading…</div>
            ) : tab === 'overview' ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <OverviewCell label="Job Code">
                    <span className="tabular-nums">{job.jobCode}</span>
                  </OverviewCell>
                  <OverviewCell label="Position">{job.positionTitle ?? '—'}</OverviewCell>
                  <OverviewCell label="Quantity">
                    <span className="tabular-nums">{job.quantity}</span>
                  </OverviewCell>
                  <OverviewCell label="Status">
                    <StatusBadge status={job.status} />
                  </OverviewCell>
                  <OverviewCell label="Deadline">{formatDate(job.deadline)}</OverviewCell>
                  <OverviewCell label="Department">{job.department || '—'}</OverviewCell>
                  <OverviewCell label="Location">{job.location || '—'}</OverviewCell>
                  <OverviewCell label="Salary Range">
                    <Mask>{job.salaryRange || '—'}</Mask>
                  </OverviewCell>
                  <OverviewCell label="Created By">
                    {job.createdByName ? (
                      <span className="inline-flex items-center gap-2">
                        <UserAvatar name={job.createdByName} userId={job.createdById} size="sm" />
                        <span className="font-normal">{job.createdByName}</span>
                      </span>
                    ) : (
                      '—'
                    )}
                  </OverviewCell>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-ink mb-1.5">Description</h3>
                  {job.description ? (
                    <p className="text-sm text-muted whitespace-pre-wrap">{job.description}</p>
                  ) : (
                    <p className="text-sm text-muted/60 italic">No description.</p>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-ink mb-1.5">Requirements</h3>
                  {job.requirements ? (
                    <p className="text-sm text-muted whitespace-pre-wrap">{job.requirements}</p>
                  ) : (
                    <p className="text-sm text-muted/60 italic">No requirements listed.</p>
                  )}
                </div>
              </div>
            ) : tab === 'applications' ? (
              <CandidatesTable
                candidates={apps}
                loading={candidatesLoading}
                showStatus
                emptyMessage="No applications found"
                onView={(cid) => navigate(`/hiring/candidates/${cid}`)}
              />
            ) : tab === 'selected' ? (
              <CandidatesTable
                candidates={selected}
                loading={candidatesLoading}
                showStatus={false}
                emptyMessage="No selected candidates"
                onView={(cid) => navigate(`/hiring/candidates/${cid}`)}
              />
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <StatCard label="Total Applications" value={stats.total} tone="total" />
                  <StatCard label="Selected" value={stats.selectedCount} tone="selected" />
                  <StatCard label="Filled Slots" value={stats.filled} tone="filled" />
                  <StatCard label="Remaining Slots" value={stats.remaining} tone="remaining" />
                </div>

                <div className="rounded-lg border border-border p-5">
                  <h3 className="text-sm font-semibold text-ink mb-3">Fill Percentage</h3>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="text-muted">Progress</span>
                    <span className="font-semibold text-ink tabular-nums">
                      {stats.fill.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-warm rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-accent h-full rounded-full transition-all"
                      style={{ width: `${stats.fill}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-border p-5">
                  <h3 className="text-sm font-semibold text-ink mb-3">Status Breakdown</h3>
                  {stats.breakdown.length === 0 ? (
                    <p className="text-sm text-muted/60 italic">No applications yet.</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {stats.breakdown.map(([status, count]) => (
                        <div
                          key={status}
                          className="flex items-center justify-between bg-surface rounded-lg p-3"
                        >
                          <span className="text-sm text-ink">{candidateStatusLabel(status)}</span>
                          <span className="inline-flex items-center justify-center rounded-full bg-warm text-muted text-xs font-semibold min-w-5 px-2 tabular-nums">
                            {count}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </Modal>

      <JobOpeningFormDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        jobOpening={job ?? null}
      />

      <ConfirmModal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        pending={del.isPending}
        title="Delete job opening?"
        message="This permanently removes the job opening and unlinks its candidates."
        confirmLabel="Delete"
        danger
      />

      {editCandidate && (
        <CandidateFormDrawer candidate={editCandidate} onClose={() => setEditCandidate(null)} />
      )}
    </>
  )
}
