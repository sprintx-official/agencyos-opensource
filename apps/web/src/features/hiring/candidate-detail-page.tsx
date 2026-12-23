import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useAuthStore } from '@/shared/lib/auth'
import { useCandidate, useCandidateAssignments } from './api'
import { AssignInterviewersModal } from './components/interviews/assign-interviewers-modal'
import { CandidateDetailHeader } from './components/candidates/detail/candidate-detail-header'
import { CandidateFormDrawer } from './components/candidates/candidate-form-drawer'
import { CandidateDetailsTab } from './components/candidates/detail/candidate-details-tab'
import { CandidateInterviewsTab } from './components/candidates/detail/candidate-interviews-tab'
import { CandidateRemarksTab } from './components/candidates/detail/candidate-remarks-tab'
import { CandidateResumeLoomCenter } from './components/candidates/detail/candidate-resume-loom-center'
import { CandidateQuestionsPanel } from './components/candidates/detail/candidate-questions-panel'
import { RemarksStatusModal } from './components/candidates/detail/remarks-status-modal'
import { useResizableColumn } from './components/candidates/detail/use-resizable-column'
import type { CandidateResumeFillDTO } from './types'

function ResizeHandle({ onMouseDown }: { onMouseDown: (e: React.MouseEvent) => void }) {
  return (
    <div
      onMouseDown={onMouseDown}
      className="hidden lg:block w-1.5 shrink-0 cursor-col-resize bg-border/60 hover:bg-accent/50 transition-colors"
      role="separator"
      aria-orientation="vertical"
    />
  )
}

type LeftTab = 'details' | 'interviews' | 'remarks'

const LEFT_TABS: { id: LeftTab; label: string }[] = [
  { id: 'details', label: 'Details' },
  { id: 'interviews', label: 'Interviews' },
  { id: 'remarks', label: 'Remarks' },
]

export function CandidateDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const role = useAuthStore((s) => s.user?.role)
  const isManager = role === 'OWNER' || role === 'HR'

  const { data: candidate, isLoading, isError } = useCandidate(id)
  const { data: assignments } = useCandidateAssignments(candidate ? id : undefined)

  const [tab, setTab] = useState<LeftTab>('details')
  const [showQuestions, setShowQuestions] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [remarksOpen, setRemarksOpen] = useState(false)
  const [resumeFill, setResumeFill] = useState<CandidateResumeFillDTO | null>(null)

  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const on = () => setIsDesktop(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const left = useResizableColumn({ initial: 340, min: 280, max: 520, side: 'left' })
  const right = useResizableColumn({ initial: 380, min: 300, max: 600, side: 'right' })

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-muted">Loading…</div>
    )
  }

  if (isError || !candidate) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-muted">Candidate not found.</p>
        <button
          type="button"
          onClick={() => navigate('/hiring?tab=candidates')}
          className="text-sm text-accent hover:underline cursor-pointer"
        >
          Back to candidates
        </button>
      </div>
    )
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4 p-4 sm:p-6 overflow-y-auto lg:overflow-hidden">
      <div className="shrink-0">
        <CandidateDetailHeader
          candidate={candidate}
          assignments={assignments}
          isManager={isManager}
          showQuestions={showQuestions}
          onToggleQuestions={() => setShowQuestions((s) => !s)}
          onAssign={() => setAssignOpen(true)}
          onRemarks={() => setRemarksOpen(true)}
          onResumeFill={setResumeFill}
          onBack={() => navigate('/hiring?tab=candidates')}
        />
      </div>

      <div className="shrink-0 flex flex-col lg:flex-row lg:flex-1 lg:min-h-0 border border-border rounded-xl overflow-hidden bg-white">
        <div
          style={isDesktop ? { width: left.width } : undefined}
          className="flex flex-col min-w-0 w-full lg:shrink-0 h-96 lg:h-auto lg:min-h-0 overflow-hidden border-b lg:border-b-0 border-border"
        >
          <div className="shrink-0 flex border-b border-border">
            {LEFT_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex-1 h-9 flex items-center justify-center text-sm font-medium transition-colors cursor-pointer ${
                  tab === t.id ? 'bg-accent text-white' : 'text-muted hover:text-ink hover:bg-warm'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4">
            {tab === 'details' && (
              <CandidateDetailsTab candidate={candidate} isManager={isManager} />
            )}
            {tab === 'interviews' && (
              <CandidateInterviewsTab candidateId={candidate.id} isManager={isManager} />
            )}
            {tab === 'remarks' && (
              <CandidateRemarksTab candidate={candidate} isManager={isManager} />
            )}
          </div>
        </div>

        <ResizeHandle onMouseDown={left.onHandleMouseDown} />

        <div className="lg:flex-1 min-w-0 h-[80vh] lg:h-auto lg:min-h-0 border-b lg:border-b-0 border-border">
          <CandidateResumeLoomCenter candidate={candidate} />
        </div>

        {showQuestions && <ResizeHandle onMouseDown={right.onHandleMouseDown} />}

        {showQuestions && (
          <div
            style={isDesktop ? { width: right.width } : undefined}
            className="flex flex-col min-w-0 w-full lg:shrink-0 h-96 lg:h-auto lg:min-h-0 overflow-hidden"
          >
            <CandidateQuestionsPanel show={showQuestions} candidateId={candidate.id} />
          </div>
        )}
      </div>

      {isManager && assignOpen && (
        <AssignInterviewersModal
          candidateId={candidate.id}
          candidateName={candidate.name}
          onClose={() => setAssignOpen(false)}
        />
      )}

      {remarksOpen && (
        <RemarksStatusModal
          candidate={candidate}
          isManager={isManager}
          onClose={() => setRemarksOpen(false)}
        />
      )}

      {resumeFill && (
        <CandidateFormDrawer
          candidate={candidate}
          initialFill={resumeFill}
          onClose={() => setResumeFill(null)}
        />
      )}
    </div>
  )
}
