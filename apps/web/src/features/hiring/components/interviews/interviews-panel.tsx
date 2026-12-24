import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { Search } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import { useInterviews } from '../../api'
import type { InterviewDTO, InterviewStatus, QuestionInterviewType } from '../../types'
import { HiringFilterPopover } from '../hiring-filter-popover'
import { InterviewTable } from './interview-table'
import { InterviewFormModal } from './interview-form-modal'
import { InterviewRescheduleModal } from './interview-reschedule-modal'
import { InterviewCancelModal } from './interview-cancel-modal'
import { InterviewFeedbackModal } from './interview-feedback-modal'
import { InterviewContextMenu } from './interview-context-menu'
import { InterviewResponsesDrawer } from './interview-responses-drawer'
import { GenerateQuestionsModal } from '../candidates/detail/generate-questions-modal'
import { InterviewReportModal } from '../candidates/detail/interview-report-modal'
import { INTERVIEW_STATUS_OPTIONS, INTERVIEW_TYPE_OPTIONS } from './interview-utils'

type FormState = { mode: 'create' | 'edit'; interview: InterviewDTO | null }

export function InterviewsPanel() {
  const navigate = useNavigate()
  const role = useAuthStore((s) => s.user?.role)
  const isManager = role === 'OWNER' || role === 'HR'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined)
  const [typeFilter, setTypeFilter] = useState<string | undefined>(undefined)
  const [form, setForm] = useState<FormState | null>(null)
  const [reschedule, setReschedule] = useState<InterviewDTO | null>(null)
  const [cancel, setCancel] = useState<InterviewDTO | null>(null)
  const [feedback, setFeedback] = useState<InterviewDTO | null>(null)
  const [generateFor, setGenerateFor] = useState<InterviewDTO | null>(null)
  const [reportFor, setReportFor] = useState<InterviewDTO | null>(null)
  const [responsesFor, setResponsesFor] = useState<InterviewDTO | null>(null)
  const [menu, setMenu] = useState<{
    interview: InterviewDTO
    pos: { x: number; y: number }
  } | null>(null)

  const { data, isLoading } = useInterviews({
    q: search.trim() || undefined,
    status: statusFilter as InterviewStatus | undefined,
    type: typeFilter as QuestionInterviewType | undefined,
  })
  const interviews = useMemo(() => data ?? [], [data])

  const handleRecordResponses = (i: InterviewDTO) => {
    if (i.responseCount === 0) {
      toast.info('No questions have been generated for this interview yet.')
      return
    }
    setResponsesFor(i)
  }

  return (
    <div className="flex flex-col gap-4 min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {isManager ? (
          <button
            data-manage="hiring"
            type="button"
            onClick={() => setForm({ mode: 'create', interview: null })}
            className="inline-flex items-center bg-accent text-white hover:bg-accent/90 rounded-lg h-9 px-4 text-sm font-medium cursor-pointer shrink-0"
          >
            + Schedule Interview
          </button>
        ) : (
          <div />
        )}
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted/70 pointer-events-none">
              <Search size={14} />
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by candidate…"
              className="h-9 w-full sm:w-72 pl-8 pr-3 text-sm rounded-md border border-border bg-white text-ink placeholder:text-muted/70 focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <HiringFilterPopover
            label="Status"
            allLabel="All statuses"
            options={INTERVIEW_STATUS_OPTIONS}
            value={statusFilter}
            onChange={setStatusFilter}
          />
          <HiringFilterPopover
            label="Type"
            allLabel="All types"
            options={INTERVIEW_TYPE_OPTIONS}
            value={typeFilter}
            onChange={setTypeFilter}
          />
        </div>
      </div>

      <InterviewTable
        interviews={interviews}
        isLoading={isLoading}
        isManager={isManager}
        onOpen={(i) => navigate(`/hiring/candidates/${i.candidateId}`)}
        onEdit={(i) => setForm({ mode: 'edit', interview: i })}
        onReschedule={(i) => setReschedule(i)}
        onCancel={(i) => setCancel(i)}
        onFeedback={(i) => setFeedback(i)}
        onGenerate={(i) => setGenerateFor(i)}
        onReport={(i) => setReportFor(i)}
        onRecordResponses={handleRecordResponses}
        onContextMenu={(x, y, i) => setMenu({ interview: i, pos: { x, y } })}
      />

      {menu && (
        <InterviewContextMenu
          interview={menu.interview}
          position={menu.pos}
          canManage={isManager}
          onClose={() => setMenu(null)}
          onEdit={(i) => setForm({ mode: 'edit', interview: i })}
          onReschedule={(i) => setReschedule(i)}
          onCancel={(i) => setCancel(i)}
          onFeedback={(i) => setFeedback(i)}
          onGenerate={(i) => setGenerateFor(i)}
          onReport={(i) => setReportFor(i)}
          onRecordResponses={handleRecordResponses}
        />
      )}

      {form && (
        <InterviewFormModal
          mode={form.mode}
          interview={form.interview}
          onClose={() => setForm(null)}
        />
      )}
      {reschedule && (
        <InterviewRescheduleModal interview={reschedule} onClose={() => setReschedule(null)} />
      )}
      {cancel && <InterviewCancelModal interview={cancel} onClose={() => setCancel(null)} />}
      {feedback && (
        <InterviewFeedbackModal interview={feedback} onClose={() => setFeedback(null)} />
      )}
      {generateFor && (
        <GenerateQuestionsModal
          interviewId={generateFor.id}
          interviewType={generateFor.type}
          hasExisting={generateFor.responseCount > 0}
          onClose={() => setGenerateFor(null)}
        />
      )}
      {reportFor && (
        <InterviewReportModal interviewId={reportFor.id} onClose={() => setReportFor(null)} />
      )}
      {responsesFor && (
        <InterviewResponsesDrawer interview={responsesFor} onClose={() => setResponsesFor(null)} />
      )}
    </div>
  )
}
