import { useMemo } from 'react'
import type { CandidateDTO, CandidateResumeFillDTO, StageAssignmentDTO } from '../../../types'
import { CandidateResumeFillAction } from './candidate-resume-fill-action'
import { StatusChip } from './candidate-detail-parts'
import { SERIF } from './candidate-detail-utils'

interface Props {
  candidate: CandidateDTO
  assignments: StageAssignmentDTO | undefined
  isManager: boolean
  showQuestions: boolean
  onToggleQuestions: () => void
  onAssign: () => void
  onRemarks: () => void
  onResumeFill: (fill: CandidateResumeFillDTO) => void
  onBack: () => void
}

const ICON = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

function BackIcon() {
  return (
    <svg {...ICON} className="w-5 h-5">
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  )
}

function PanelIcon({ open }: { open: boolean }) {
  return (
    <svg {...ICON} className="w-4 h-4">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M15 4v16" />
      {open ? <path d="M9 10l-2 2 2 2" /> : <path d="M19 10l2 2-2 2" />}
    </svg>
  )
}

function UsersIcon() {
  return (
    <svg {...ICON} className="w-4 h-4">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function ChatIcon() {
  return (
    <svg {...ICON} className="w-4 h-4">
      <path d="M21 11.5a8.38 8.38 0 0 1-8.5 8.5 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8A8.5 8.5 0 0 1 12.5 3 8.38 8.38 0 0 1 21 11.5z" />
    </svg>
  )
}

export function CandidateDetailHeader({
  candidate,
  assignments,
  isManager,
  showQuestions,
  onToggleQuestions,
  onAssign,
  onRemarks,
  onResumeFill,
  onBack,
}: Props) {
  const interviewerNames = useMemo(() => {
    if (!assignments) return [] as string[]
    const byId = new Map<string, string>()
    for (const u of [
      ...assignments.callInterview,
      ...assignments.technicalInterview,
      ...assignments.finalInterview,
    ]) {
      byId.set(u.id, u.name)
    }
    return [...byId.values()]
  }, [assignments])

  return (
    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-border pb-4">
      <div className="flex items-start gap-3 min-w-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to candidates"
          className="shrink-0 p-2 -ml-2 rounded-lg text-muted hover:text-ink hover:bg-warm cursor-pointer transition-colors"
        >
          <BackIcon />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <h1
              className="text-2xl md:text-3xl text-ink leading-tight wrap-break-word min-w-0"
              style={SERIF}
            >
              {candidate.name}
            </h1>
            <StatusChip status={candidate.status} />
          </div>
          <p className="text-xs text-muted mt-1">
            Assigned interviewers:{' '}
            {interviewerNames.length ? interviewerNames.join(', ') : 'None assigned'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        <CandidateResumeFillAction
          candidate={candidate}
          isManager={isManager}
          onFillReady={onResumeFill}
        />
        <button
          type="button"
          onClick={onToggleQuestions}
          className="inline-flex items-center gap-1.5 border border-border text-ink hover:bg-warm rounded-lg h-9 px-3 text-sm font-medium cursor-pointer"
        >
          <PanelIcon open={showQuestions} />
          {showQuestions ? 'Hide Questions' : 'Show Questions'}
        </button>
        {isManager && (
          <button
            data-manage="hiring"
            type="button"
            onClick={onAssign}
            className="inline-flex items-center gap-1.5 border border-border text-ink hover:bg-warm rounded-lg h-9 px-3 text-sm font-medium cursor-pointer"
          >
            <UsersIcon />
            Assign Interviewers
          </button>
        )}
        <button
          type="button"
          onClick={onRemarks}
          className="inline-flex items-center gap-1.5 bg-accent text-white hover:bg-accent/90 rounded-lg h-9 px-3 text-sm font-medium cursor-pointer"
        >
          <ChatIcon />
          Remarks &amp; Status
        </button>
      </div>
    </div>
  )
}
