import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { MailPlus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmModal } from '@/shared/components/checklist'
import { useAuthStore } from '@/shared/lib/auth'
import { extractErrorMessage } from '@/shared/lib/api'
import {
  useCandidates,
  useDeleteCandidate,
  useJobOpenings,
  usePositions,
  useUpdateCandidate,
  type CandidateBody,
} from '../../api'
import type { CandidateDTO } from '../../types'
import { AssignInterviewersModal } from '../interviews/assign-interviewers-modal'
import { CandidateKanban } from './candidate-kanban'
import { CandidateContextMenu } from './candidate-context-menu'
import { CandidateFormDrawer } from './candidate-form-drawer'
import { CandidatesListTable } from './candidates-list-table'
import { CareersEmailImportList } from '../careers-email/careers-email-import-list'
import { HiringFilterPopover } from '../hiring-filter-popover'
import { HiringSortPopover } from '../hiring-sort-popover'
import { CANDIDATE_KANBAN_COLUMNS } from '@/shared/lib/constants'
import type { CandidateSort } from './table/column-types'
import { sortCandidates } from './table/sort-candidates'

type SortKey = 'newest' | 'oldest' | 'name_asc' | 'name_desc' | 'exp_desc' | 'exp_asc'

const STATUS_OPTIONS = CANDIDATE_KANBAN_COLUMNS.map((c) => ({ value: c.id, label: c.label }))
const EXPERIENCE_OPTIONS = [
  { value: '0-2', label: '0 – 2 years' },
  { value: '3-5', label: '3 – 5 years' },
  { value: '6+', label: '6+ years' },
]
const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name_asc', label: 'Name A → Z' },
  { value: 'name_desc', label: 'Name Z → A' },
  { value: 'exp_desc', label: 'Experience: High → Low' },
  { value: 'exp_asc', label: 'Experience: Low → High' },
]

const SORT_PRESETS: Record<SortKey, CandidateSort> = {
  newest: { by: 'createdAt', order: 'desc' },
  oldest: { by: 'createdAt', order: 'asc' },
  name_asc: { by: 'name', order: 'asc' },
  name_desc: { by: 'name', order: 'desc' },
  exp_desc: { by: 'experienceYears', order: 'desc' },
  exp_asc: { by: 'experienceYears', order: 'asc' },
}

function sortPreset(sort: CandidateSort): SortKey {
  return (
    (Object.entries(SORT_PRESETS).find(
      ([, preset]) => preset.by === sort.by && preset.order === sort.order,
    )?.[0] as SortKey | undefined) ?? 'newest'
  )
}

function inExperienceRange(years: number | null, range: string | undefined): boolean {
  if (!range) return true
  if (years == null) return false
  if (range === '0-2') return years <= 2
  if (range === '3-5') return years >= 3 && years <= 5
  if (range === '6+') return years >= 6
  return true
}

export function CandidatesPanel() {
  const role = useAuthStore((s) => s.user?.role)
  const isManager = role === 'OWNER' || role === 'HR'
  const navigate = useNavigate()
  const [view, setView] = useState<'list' | 'kanban'>('list')
  const [search, setSearch] = useState('')
  const [positionFilter, setPositionFilter] = useState<string | undefined>(undefined)
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined)
  const [experienceFilter, setExperienceFilter] = useState<string | undefined>(undefined)
  const [sort, setSort] = useState<CandidateSort>(SORT_PRESETS.newest)

  const [formOpen, setFormOpen] = useState(false)
  const [emailImportOpen, setEmailImportOpen] = useState(false)
  const [editCandidate, setEditCandidate] = useState<CandidateDTO | null>(null)
  const [deleteCandidate, setDeleteCandidate] = useState<CandidateDTO | null>(null)
  const [assignTarget, setAssignTarget] = useState<CandidateDTO | null>(null)
  const [menu, setMenu] = useState<{
    candidate: CandidateDTO
    pos: { x: number; y: number }
  } | null>(null)

  const del = useDeleteCandidate()
  const updateCandidate = useUpdateCandidate()
  const { data: positions } = usePositions()
  const { data: jobOpenings = [] } = useJobOpenings({ status: 'ACTIVE' }, isManager)
  const { data, isLoading } = useCandidates({ q: search.trim() || undefined })
  const candidates = useMemo(() => data ?? [], [data])

  const positionOptions = (positions ?? []).map((p) => ({ value: p.title, label: p.title }))

  // All four controls apply to both views: filter then sort one set fed to the list + the kanban.
  const processed = useMemo(() => {
    let rows = candidates
    if (positionFilter) rows = rows.filter((c) => c.appliedJobOpeningTitle === positionFilter)
    if (experienceFilter)
      rows = rows.filter((c) => inExperienceRange(c.experienceYears, experienceFilter))
    if (statusFilter) rows = rows.filter((c) => c.status === statusFilter)
    return sortCandidates(rows, sort)
  }, [candidates, positionFilter, experienceFilter, statusFilter, sort])

  async function updateField(id: string, body: Partial<CandidateBody>) {
    try {
      await updateCandidate.mutateAsync({ id, body })
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update candidate'))
      throw err
    }
  }

  async function confirmDelete() {
    if (!deleteCandidate) return
    try {
      await del.mutateAsync(deleteCandidate.id)
      toast.success('Candidate deleted')
      setDeleteCandidate(null)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed'))
    }
  }

  if (emailImportOpen && isManager) {
    return (
      <CareersEmailImportList
        onBack={() => setEmailImportOpen(false)}
        onOpenCandidate={(candidateId) => navigate(`/hiring/candidates/${candidateId}`)}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4 min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {isManager ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              data-manage="hiring"
              type="button"
              onClick={() => setFormOpen(true)}
              className="inline-flex items-center bg-accent text-white hover:bg-accent/90 rounded-lg h-9 px-4 text-sm font-medium cursor-pointer shrink-0"
            >
              + Add Candidate
            </button>
            <button
              data-manage="hiring"
              type="button"
              onClick={() => setEmailImportOpen(true)}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-medium text-ink hover:bg-warm"
            >
              <MailPlus size={15} /> Import from Email
            </button>
          </div>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="hidden md:flex border border-border rounded-lg overflow-hidden h-9">
            {(['list', 'kanban'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 text-sm font-medium transition-colors capitalize cursor-pointer ${
                  view === v ? 'bg-accent text-white' : 'bg-white text-ink hover:bg-warm'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="relative flex-1 sm:flex-none">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted/70 pointer-events-none">
              <Search size={14} />
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, position…"
              className="h-9 w-full sm:w-72 pl-8 pr-3 text-sm rounded-md border border-border bg-white text-ink placeholder:text-muted/70 focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <HiringFilterPopover
          label="Position"
          allLabel="All positions"
          options={positionOptions}
          value={positionFilter}
          onChange={setPositionFilter}
        />
        <HiringFilterPopover
          label="Status"
          allLabel="All statuses"
          options={STATUS_OPTIONS}
          value={statusFilter}
          onChange={setStatusFilter}
        />
        <HiringFilterPopover
          label="Experience"
          allLabel="All experience"
          options={EXPERIENCE_OPTIONS}
          value={experienceFilter}
          onChange={setExperienceFilter}
        />
        <HiringSortPopover
          value={sortPreset(sort)}
          options={SORT_OPTIONS}
          onChange={(preset) => setSort(SORT_PRESETS[preset])}
        />
      </div>

      {view === 'list' ? (
        <CandidatesListTable
          candidates={processed}
          jobOpenings={jobOpenings}
          isLoading={isLoading}
          canManage={isManager}
          sort={sort}
          onSortChange={setSort}
          onFieldUpdate={updateField}
          onOpen={(c) => navigate(`/hiring/candidates/${c.id}`)}
          onEdit={(c) => setEditCandidate(c)}
          onDelete={(c) => setDeleteCandidate(c)}
          onAssign={(c) => setAssignTarget(c)}
        />
      ) : (
        <CandidateKanban
          candidates={processed}
          readOnly={!isManager}
          onOpen={(c) => navigate(`/hiring/candidates/${c.id}`)}
          onEdit={(c) => setEditCandidate(c)}
          onDelete={(c) => setDeleteCandidate(c)}
          onContextMenu={(x, y, c) => setMenu({ candidate: c, pos: { x, y } })}
        />
      )}

      {menu && (
        <CandidateContextMenu
          candidate={menu.candidate}
          position={menu.pos}
          canManage={isManager}
          onClose={() => setMenu(null)}
          onOpen={(c) => navigate(`/hiring/candidates/${c.id}`)}
          onEdit={(c) => setEditCandidate(c)}
          onAssign={(c) => setAssignTarget(c)}
        />
      )}

      {assignTarget && (
        <AssignInterviewersModal
          candidateId={assignTarget.id}
          candidateName={assignTarget.name}
          onClose={() => setAssignTarget(null)}
        />
      )}

      {formOpen && <CandidateFormDrawer candidate={null} onClose={() => setFormOpen(false)} />}
      {editCandidate && (
        <CandidateFormDrawer candidate={editCandidate} onClose={() => setEditCandidate(null)} />
      )}

      <ConfirmModal
        open={!!deleteCandidate}
        onClose={() => setDeleteCandidate(null)}
        onConfirm={confirmDelete}
        pending={del.isPending}
        title="Delete candidate?"
        message="This permanently removes the candidate and their application."
        confirmLabel="Delete"
        danger
      />
    </div>
  )
}
